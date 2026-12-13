import { createFileRoute } from "@tanstack/react-router";
import { type StripeEnv, createStripeClient, verifyWebhook } from "@/lib/stripe.server";

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
const iso = (s?: number | null) => (s ? new Date(s * 1000).toISOString() : null);
const LIVE = ["active", "trialing", "past_due"];

async function cardFor(env: StripeEnv, pm: unknown) {
  try {
    const id = typeof pm === "string" ? pm : (pm as { id?: string } | null)?.id;
    if (!id) return {};
    const p = await createStripeClient(env).paymentMethods.retrieve(id);
    return { card_brand: p.card?.brand ?? null, card_last4: p.card?.last4 ?? null };
  } catch {
    return {};
  }
}

async function upsertSubscription(sub: any, env: StripeEnv) {
  const userId = sub.metadata?.userId;
  if (!userId) return console.error("subscription without userId", sub.id);
  const item = sub.items?.data?.[0];
  const priceId = item?.price?.lookup_key || item?.price?.metadata?.lovable_external_id || item?.price?.id;
  const periodEnd = item?.current_period_end ?? sub.current_period_end;
  const s = await db();
  const { data: prev } = await s.from("subscriptions").select("holds_founding_spot, stripe_subscription_id").eq("member_id", userId).maybeSingle();
  const sameSub = prev?.stripe_subscription_id === sub.id;
  const holds = sameSub ? prev?.holds_founding_spot ?? false : sub.metadata?.holds_founding_spot === "true";
  await s.from("subscriptions").upsert(
    {
      member_id: userId,
      plan: priceId,
      price_id: priceId,
      price_cents: item?.price?.unit_amount ?? 0,
      status: sub.status,
      trial_ends: iso(sub.trial_end),
      current_period_end: iso(periodEnd),
      cancel_at_period_end: !!sub.cancel_at_period_end,
      stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id,
      stripe_subscription_id: sub.id,
      environment: env,
      holds_founding_spot: holds,
      ...(await cardFor(env, sub.default_payment_method)),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "member_id" },
  );
  if (sub.status === "trialing") {
    const { data: ver } = await s.from("verifications").select("id_number_hash").eq("member_id", userId).eq("status", "approved").order("created_at", { ascending: false }).limit(1).maybeSingle();
    await s.from("trial_claims").upsert({ member_id: userId, id_number_hash: ver?.id_number_hash ?? null }, { onConflict: "member_id", ignoreDuplicates: true });
  }
  if (LIVE.includes(sub.status)) {
    // Unpause; never lift a lock or ban here.
    await s.from("members").update({ status: "active", ...(priceId === "founding_monthly" && { founding_badge: true }) }).eq("id", userId).eq("status", "paused");
    if (priceId === "founding_monthly") await s.from("members").update({ founding_badge: true }).eq("id", userId);
  }
}

async function subscriptionDeleted(sub: any, env: StripeEnv) {
  const s = await db();
  const { data: row } = await s.from("subscriptions").select("member_id, holds_founding_spot").eq("stripe_subscription_id", sub.id).maybeSingle();
  if (!row) return;
  // Canceled during the trial: give the $4.99 spot back.
  const neverPaid = sub.trial_end && sub.canceled_at && sub.canceled_at <= sub.trial_end;
  if (row.holds_founding_spot && neverPaid) await s.rpc("release_paid_founding_spot");
  await s.from("subscriptions").update({ status: "canceled", environment: env, holds_founding_spot: row.holds_founding_spot && !neverPaid, updated_at: new Date().toISOString() }).eq("stripe_subscription_id", sub.id);
  // Paused, not deleted.
  await s.from("members").update({ status: "paused" }).eq("id", row.member_id).eq("status", "active");
}

async function memberForCustomer(customerId: string | null | undefined) {
  if (!customerId) return null;
  const { data } = await (await db()).from("subscriptions").select("member_id").eq("stripe_customer_id", customerId).maybeSingle();
  return data?.member_id ?? null;
}

async function disputeCreated(d: any, env: StripeEnv) {
  const stripe = createStripeClient(env);
  const chargeId = typeof d.charge === "string" ? d.charge : d.charge?.id;
  let customer: string | null = null;
  if (chargeId) {
    const ch = await stripe.charges.retrieve(chargeId);
    customer = typeof ch.customer === "string" ? ch.customer : ch.customer?.id ?? null;
  }
  const memberId = await memberForCustomer(customer);
  const s = await db();
  await s.from("payment_disputes").upsert(
    { stripe_dispute_id: d.id, stripe_charge_id: chargeId, member_id: memberId, amount_cents: d.amount, reason: d.reason, status: "open", environment: env },
    { onConflict: "stripe_dispute_id" },
  );
  if (memberId) {
    // Lock immediately. Bans stay bans.
    await s.from("members").update({ status: "locked" }).eq("id", memberId).neq("status", "banned");
    await s.from("audit_log").insert({ action: "account_locked_dispute", target_member_id: memberId, target_table: "payment_disputes", target_id: d.id });
  }
}

async function disputeClosed(d: any) {
  await (await db()).from("payment_disputes").update({ status: d.status ?? "closed", closed_at: new Date().toISOString() }).eq("stripe_dispute_id", d.id);
}

async function chargeReminder(obj: any, kind: "trial" | "renewal") {
  const memberId = obj.metadata?.userId ?? (await memberForCustomer(typeof obj.customer === "string" ? obj.customer : obj.customer?.id));
  if (!memberId) return;
  const when = kind === "trial" ? iso(obj.trial_end) : iso(obj.next_payment_attempt ?? obj.period_end);
  // Email sending is wired up with notifications; for now record that the reminder is due.
  await (await db()).from("subscriptions").update({ reminder_sent_for: when }).eq("member_id", memberId);
  console.log(`charge reminder due (${kind})`, memberId, when);
}

async function handle(req: Request, env: StripeEnv) {
  const event = await verifyWebhook(req, env);
  const o = event.data.object;
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
      return upsertSubscription(o, env);
    case "customer.subscription.deleted":
      return subscriptionDeleted(o, env);
    case "checkout.session.expired":
      if (o.metadata?.holds_founding_spot === "true") await (await db()).rpc("release_paid_founding_spot");
      return;
    case "checkout.session.completed":
      if (o.subscription) {
        const sub = await createStripeClient(env).subscriptions.retrieve(typeof o.subscription === "string" ? o.subscription : o.subscription.id);
        return upsertSubscription(sub, env);
      }
      return;
    case "invoice.payment_failed":
      console.log("payment failed", o.customer);
      return;
    case "charge.dispute.created":
      return disputeCreated(o, env);
    case "charge.dispute.closed":
      return disputeClosed(o);
    case "customer.subscription.trial_will_end":
      return chargeReminder(o, "trial");
    case "invoice.upcoming":
      return chargeReminder(o, "renewal");
    default:
      console.log("Unhandled event:", event.type);
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") return Response.json({ received: true, ignored: "invalid env" });
        try {
          await handle(request, rawEnv);
          return Response.json({ received: true });
        } catch (e) {
          console.error("Webhook error:", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
