import { createServerFn } from "@tanstack/react-start";
import type Stripe from "stripe";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { type StripeEnv, createStripeClient, getStripeErrorMessage } from "@/lib/stripe.server";
import { canSwitchPlan, isPaidPriceId, TRIAL_DAYS, type PaidPriceId } from "@/lib/billing";

const ENVS = ["sandbox", "live"] as const;
const env = (v: unknown): StripeEnv => {
  if (!ENVS.includes(v as StripeEnv)) throw new Error("Invalid environment");
  return v as StripeEnv;
};
const LIVE_STATUSES = ["active", "trialing", "past_due"];

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function requireVerifiedActive(supabase: any, userId: string) {
  const { data: m } = await supabase.from("members").select("verified, status").eq("id", userId).maybeSingle();
  if (!m?.verified) throw new Error("Finish verification first.");
  if (m.status === "locked" || m.status === "banned" || m.status === "on_hold") throw new Error("Your account can't start a plan right now.");
}

async function resolveOrCreateCustomer(stripe: Stripe, options: { email?: string | undefined; userId: string }): Promise<string> {
  if (!/^[a-zA-Z0-9_-]+$/.test(options.userId)) throw new Error("Invalid userId");
  const found = await stripe.customers.search({ query: `metadata['userId']:'${options.userId}'`, limit: 1 });
  if (found.data[0]) return found.data[0].id;
  if (options.email) {
    const existing = await stripe.customers.list({ email: options.email, limit: 1 });
    const customer = existing.data[0];
    if (customer) {
      if (customer.metadata?.["userId"] !== options.userId) {
        await stripe.customers.update(customer.id, { metadata: { ...customer.metadata, userId: options.userId } });
      }
      return customer.id;
    }
  }
  const created = await stripe.customers.create({ ...(options.email && { email: options.email }), metadata: { userId: options.userId } });
  return created.id;
}

/** First 200 verified members: free for life, no card. */
export const claimFreeFounding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await requireVerifiedActive(supabase, userId);
    const db = await admin();
    const { data: existing } = await db.from("subscriptions").select("status").eq("member_id", userId).maybeSingle();
    if (existing && LIVE_STATUSES.includes(existing.status)) return { error: "You already have a plan." };
    const { data: ok } = await db.rpc("claim_free_founding_spot");
    if (!ok) return { error: "The free spots are all taken." };
    await db.from("subscriptions").upsert(
      { member_id: userId, plan: "founding_free", price_id: "founding_free", price_cents: 0, status: "active", stripe_subscription_id: null, cancel_at_period_end: false, holds_founding_spot: true, updated_at: new Date().toISOString() },
      { onConflict: "member_id" },
    );
    await db.from("members").update({ founding_badge: true, status: "active" }).eq("id", userId);
    await db.from("audit_log").insert({ actor_id: userId, action: "founding_free_claimed", target_member_id: userId });
    return { ok: true as const };
  });

export const createCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { priceId: string; returnUrl: string; environment: StripeEnv }) => {
    if (!isPaidPriceId(d.priceId)) throw new Error("Invalid plan");
    if (!/^https?:\/\//.test(d.returnUrl)) throw new Error("Invalid return URL");
    return { priceId: d.priceId as PaidPriceId, returnUrl: d.returnUrl, environment: env(d.environment) };
  })
  .handler(async ({ data, context }): Promise<{ clientSecret: string; trial: boolean } | { error: string }> => {
    const { supabase, userId } = context;
    try {
      await requireVerifiedActive(supabase, userId);
    } catch (e) {
      return { error: (e as Error).message };
    }
    const db = await admin();
    const { data: existing } = await db.from("subscriptions").select("status, plan").eq("member_id", userId).maybeSingle();
    if (existing && LIVE_STATUSES.includes(existing.status)) return { error: "You already have a plan. Manage it on Billing." };

    // One trial per verified person: by member, and by the hashed ID number from their approved verification.
    const { data: ver } = await db.from("verifications").select("id_number_hash").eq("member_id", userId).eq("status", "approved").order("created_at", { ascending: false }).limit(1).maybeSingle();
    let trialUsed = false;
    {
      const { data: byMember } = await db.from("trial_claims").select("member_id").eq("member_id", userId).maybeSingle();
      trialUsed = !!byMember;
      if (!trialUsed && ver?.id_number_hash) {
        const { data: byId } = await db.from("trial_claims").select("member_id").eq("id_number_hash", ver.id_number_hash).maybeSingle();
        trialUsed = !!byId;
      }
    }

    let heldSpot = false;
    if (data.priceId === "founding_monthly") {
      const { data: ok } = await db.rpc("hold_paid_founding_spot");
      if (!ok) return { error: "The $4.99 Founding spots are all taken." };
      heldSpot = true;
    }

    try {
      const stripe = createStripeClient(data.environment);
      const prices = await stripe.prices.list({ lookup_keys: [data.priceId] });
      const price = prices.data[0];
      if (!price) throw new Error("Price not found");
      const { data: { user } } = await supabase.auth.getUser();
      const customer = await resolveOrCreateCustomer(stripe, { email: user?.email ?? undefined, userId });
      const meta = { userId, plan: data.priceId, holds_founding_spot: heldSpot ? "true" : "false", managed_payments: "true" };
      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        ui_mode: "embedded_page",
        line_items: [{ price: price.id, quantity: 1 }],
        customer,
        return_url: data.returnUrl,
        payment_method_collection: "always",
        expires_at: Math.floor(Date.now() / 1000) + 60 * 60, // releases a held spot within an hour if abandoned
        metadata: meta,
        subscription_data: {
          metadata: meta,
          ...(!trialUsed && { trial_period_days: TRIAL_DAYS, trial_settings: { end_behavior: { missing_payment_method: "cancel" } } }),
        },
        managed_payments: { enabled: true },
      } as Stripe.Checkout.SessionCreateParams);
      return { clientSecret: session.client_secret ?? "", trial: !trialUsed };
    } catch (error) {
      if (heldSpot) await db.rpc("release_paid_founding_spot");
      return { error: getStripeErrorMessage(error) };
    }
  });

export const cancelMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { environment: StripeEnv }) => ({ environment: env(d.environment) }))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: sub } = await supabase.from("subscriptions").select("*").eq("member_id", userId).maybeSingle();
    if (!sub?.stripe_subscription_id) return { error: "No paid plan to cancel." };
    try {
      const stripe = createStripeClient(data.environment);
      await stripe.subscriptions.update(sub.stripe_subscription_id, { cancel_at_period_end: true });
      const db = await admin();
      // A $4.99 spot held during the trial goes back to the line right away.
      if (sub.status === "trialing" && sub.holds_founding_spot) {
        await db.rpc("release_paid_founding_spot");
        await db.from("subscriptions").update({ holds_founding_spot: false }).eq("member_id", userId);
      }
      await db.from("subscriptions").update({ cancel_at_period_end: true, updated_at: new Date().toISOString() }).eq("member_id", userId);
      return { ok: true as const };
    } catch (e) {
      return { error: getStripeErrorMessage(e) };
    }
  });

export const resumeMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { environment: StripeEnv }) => ({ environment: env(d.environment) }))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: sub } = await supabase.from("subscriptions").select("*").eq("member_id", userId).maybeSingle();
    if (!sub?.stripe_subscription_id || !LIVE_STATUSES.includes(sub.status)) return { error: "Start a new plan from Checkout." };
    const db = await admin();
    let reheld = false;
    if (sub.price_id === "founding_monthly" && !sub.holds_founding_spot && sub.status === "trialing") {
      const { data: ok } = await db.rpc("hold_paid_founding_spot");
      if (!ok) return { error: "Your Founding spot went to the next person. Pick another plan after your trial." };
      reheld = true;
    }
    try {
      const stripe = createStripeClient(data.environment);
      await stripe.subscriptions.update(sub.stripe_subscription_id, { cancel_at_period_end: false });
      await db.from("subscriptions").update({ cancel_at_period_end: false, ...(reheld && { holds_founding_spot: true }), updated_at: new Date().toISOString() }).eq("member_id", userId);
      return { ok: true as const };
    } catch (e) {
      if (reheld) await db.rpc("release_paid_founding_spot");
      return { error: getStripeErrorMessage(e) };
    }
  });

/** Monthly <-> Annual. Takes effect at the next renewal. */
export const switchPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { to: string; environment: StripeEnv }) => {
    if (d.to !== "lobby_monthly" && d.to !== "lobby_yearly") throw new Error("Invalid plan");
    return { to: d.to, environment: env(d.environment) };
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: sub } = await supabase.from("subscriptions").select("*").eq("member_id", userId).maybeSingle();
    if (!sub?.stripe_subscription_id || !canSwitchPlan(sub.price_id, data.to)) return { error: "This plan can't be switched." };
    try {
      const stripe = createStripeClient(data.environment);
      const prices = await stripe.prices.list({ lookup_keys: [data.to] });
      const next = prices.data[0];
      if (!next) throw new Error("Price not found");
      const s = await stripe.subscriptions.retrieve(sub.stripe_subscription_id);
      const scheduleId = typeof s.schedule === "string" ? s.schedule : s.schedule?.id;
      const schedule = scheduleId
        ? await stripe.subscriptionSchedules.retrieve(scheduleId)
        : await stripe.subscriptionSchedules.create({ from_subscription: s.id });
      const current = schedule.phases[0]!;
      await stripe.subscriptionSchedules.update(schedule.id, {
        end_behavior: "release",
        phases: [
          { items: current.items.map((i) => ({ price: typeof i.price === "string" ? i.price : i.price.id, quantity: i.quantity ?? 1 })), start_date: current.start_date, end_date: current.end_date },
          { items: [{ price: next.id, quantity: 1 }] },
        ],
      });
      return { ok: true as const };
    } catch (e) {
      return { error: getStripeErrorMessage(e) };
    }
  });

export const createPortalSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { returnUrl: string; environment: StripeEnv }) => ({ returnUrl: d.returnUrl, environment: env(d.environment) }))
  .handler(async ({ data, context }): Promise<{ url: string } | { error: string }> => {
    const { supabase, userId } = context;
    const { data: sub } = await supabase.from("subscriptions").select("stripe_customer_id").eq("member_id", userId).maybeSingle();
    if (!sub?.stripe_customer_id) return { error: "No card on file yet." };
    try {
      const stripe = createStripeClient(data.environment);
      const portal = await stripe.billingPortal.sessions.create({ customer: sub.stripe_customer_id, return_url: data.returnUrl });
      return { url: portal.url };
    } catch (e) {
      return { error: getStripeErrorMessage(e) };
    }
  });
