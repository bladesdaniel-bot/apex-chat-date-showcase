import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { CreditCard, LifeBuoy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { FormError, GhostButton, PrimaryButton } from "@/components/lobby/ui";
import { getStripeEnvironment } from "@/lib/stripe";
import { cancelMembership, createPortalSession, resumeMembership, switchPlan } from "@/lib/billing.functions";
import { PLANS, statusLabel, type PlanId } from "@/lib/billing";

export const Route = createFileRoute("/billing")({
  head: () => ({
    meta: [
      { title: "Billing | Apex Chat Date" },
      { name: "description", content: "See your Apex Chat Date plan, card and trial, and cancel or resume anytime." },
      { property: "og:title", content: "Billing | Apex Chat Date" },
      { property: "og:description", content: "See your Apex Chat Date plan, card and trial, and cancel or resume anytime." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BillingPage,
});

type Sub = {
  plan: string; price_id: string | null; status: string; trial_ends: string | null; current_period_end: string | null;
  cancel_at_period_end: boolean; card_brand: string | null; card_last4: string | null; stripe_subscription_id: string | null;
};

function BillingPage() {
  const { ready, session } = useAuth();
  const [sub, setSub] = useState<Sub | null | undefined>(undefined);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    const { data } = await supabase.from("subscriptions")
      .select("plan, price_id, status, trial_ends, current_period_end, cancel_at_period_end, card_brand, card_last4, stripe_subscription_id")
      .eq("member_id", session.user.id).maybeSingle();
    setSub((data as Sub | null) ?? null);
  }, [session]);

  useEffect(() => {
    void load();
    if (!session) return;
    const ch = supabase.channel(`billing:${session.user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "subscriptions", filter: `member_id=eq.${session.user.id}` }, () => void load())
      .subscribe();
    return () => void supabase.removeChannel(ch);
  }, [load, session]);

  async function run(fn: () => Promise<{ error?: string } | { ok: true }>, done?: string) {
    setBusy(true); setError(null); setNote(null);
    const r = await fn();
    setBusy(false); setConfirm(false);
    if ("error" in r && r.error) return setError(r.error);
    if (done) setNote(done);
    await load();
  }

  async function openPortal() {
    setError(null);
    const r = await createPortalSession({ data: { returnUrl: window.location.href, environment: getStripeEnvironment() } });
    if ("error" in r) return setError(r.error);
    window.open(r.url, "_blank", "noopener");
  }

  if (!ready) return null;
  if (!session) {
    return (
      <section className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-3xl font-bold">Billing</h1>
        <Link to="/join" className="mt-6 flex min-h-12 items-center justify-center rounded-2xl bg-primary font-semibold text-primary-foreground">Log in</Link>
      </section>
    );
  }
  if (sub === undefined) return <section className="mx-auto max-w-md px-4 py-12 text-muted-foreground">Loading...</section>;

  const planId = (sub?.price_id ?? sub?.plan) as PlanId | undefined;
  const plan = planId && planId in PLANS ? PLANS[planId] : null;
  const isLive = sub && ["active", "trialing", "past_due"].includes(sub.status);
  const isFree = planId === "founding_free";
  const switchTo = planId === "lobby_monthly" ? "lobby_yearly" : planId === "lobby_yearly" ? "lobby_monthly" : null;
  const env = () => ({ data: { environment: getStripeEnvironment() } });

  return (
    <section className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-3xl font-bold">Billing</h1>

      {!sub || !isLive ? (
        <div className="mt-6 rounded-2xl border border-border bg-card p-5">
          <p className="font-semibold">{sub?.status === "canceled" ? "Your membership is paused" : "No plan yet"}</p>
          <p className="mt-1 text-secondary-foreground">{sub?.status === "canceled" ? "Your profile and chats are saved. Come back anytime." : "Pick a plan to get started."}</p>
          <Link to="/checkout" className="mt-4 flex min-h-12 items-center justify-center rounded-2xl bg-primary font-semibold text-primary-foreground">
            {sub?.status === "canceled" ? "Resume membership" : "See plans"}
          </Link>
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">Plan</p>
              <p className="text-xl font-semibold">{plan?.name ?? sub.plan}</p>
            </div>
            <p className="font-display text-xl font-bold">{plan?.label}</p>
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-secondary-foreground">Status</dt><dd className="font-semibold">{isFree ? "Active for life" : statusLabel(sub)}</dd></div>
            {!isFree && (
              <div className="flex justify-between"><dt className="text-secondary-foreground">Card</dt><dd className="font-semibold">{sub.card_last4 ? `${sub.card_brand ?? "Card"} ending ${sub.card_last4}` : "On file"}</dd></div>
            )}
          </dl>

          {!isFree && (
            <div className="mt-5 space-y-3">
              <GhostButton onClick={openPortal}><CreditCard className="mr-2 h-4 w-4" aria-hidden />Update card</GhostButton>
              {switchTo && !sub.cancel_at_period_end && (
                <GhostButton disabled={busy} onClick={() => run(() => switchPlan({ data: { to: switchTo, environment: getStripeEnvironment() } }), `You'll switch to ${PLANS[switchTo].name} at your next renewal.`)}>
                  Switch to {PLANS[switchTo].name} ({PLANS[switchTo].label}) at renewal
                </GhostButton>
              )}
              {sub.cancel_at_period_end ? (
                <PrimaryButton disabled={busy} onClick={() => run(() => resumeMembership(env()), "Welcome back. Your membership continues.")}>Resume membership</PrimaryButton>
              ) : confirm ? (
                <div className="rounded-2xl border border-destructive/50 bg-surface-2 p-4">
                  <p className="font-semibold">Cancel your membership?</p>
                  <p className="mt-1 text-sm text-secondary-foreground">
                    You keep access until the end of this {sub.status === "trialing" ? "trial" : "period"}, then your account is paused, not deleted.
                    {planId === "founding_monthly" && sub.status === "trialing" ? " Your $4.99 Founding spot goes to the next person in line." : ""}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <GhostButton onClick={() => setConfirm(false)}>Keep it</GhostButton>
                    <button disabled={busy} onClick={() => run(() => cancelMembership(env()), "Canceled. You won't be charged again.")} className="flex min-h-12 items-center justify-center rounded-2xl bg-destructive font-semibold text-destructive-foreground disabled:opacity-50">
                      Yes, cancel
                    </button>
                  </div>
                </div>
              ) : (
                <GhostButton onClick={() => setConfirm(true)}>Cancel membership</GhostButton>
              )}
            </div>
          )}
        </div>
      )}

      <FormError>{error}</FormError>
      {note && <p className="mt-4 rounded-xl border border-success/40 bg-surface-2 px-4 py-3 text-sm text-success" role="status">{note}</p>}

      <div className="mt-6 flex gap-3 rounded-2xl border border-border bg-surface-2 p-5">
        <LifeBuoy className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
        <p className="text-sm text-secondary-foreground">
          Charge you don't recognize? <Link to="/support" className="font-semibold text-primary underline">Contact support before your bank.</Link> We fix most billing problems within 24 hours. A bank dispute locks your account while it's reviewed.
        </p>
      </div>
    </section>
  );
}
