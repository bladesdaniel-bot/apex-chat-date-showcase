import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { Check, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PrimaryButton, FormError } from "@/components/lobby/ui";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { claimFreeFounding, createCheckoutSession } from "@/lib/billing.functions";
import { foundingTier, PLANS, TRIAL_DAYS, type PaidPriceId, type Spots } from "@/lib/billing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/checkout")({
  validateSearch: (s: Record<string, unknown>): { session_id?: string | undefined } => ({
    session_id: typeof s["session_id"] === "string" ? s["session_id"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Checkout | Apex Chat Date" },
      { name: "description", content: "Pick your Apex Chat Date plan and start your 14-day free trial." },
      { property: "og:title", content: "Checkout | Apex Chat Date" },
      { property: "og:description", content: "Pick your Apex Chat Date plan and start your 14-day free trial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CheckoutPage,
});

function fmtDate(d: Date) {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function CheckoutPage() {
  const { session_id } = Route.useSearch();
  const { ready, session, member, refresh } = useAuth();
  const navigate = useNavigate();
  const [spots, setSpots] = useState<Spots | null>(null);
  const [plan, setPlan] = useState<PaidPriceId>("lobby_monthly");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = () => supabase.from("founding_spots").select("free_total, free_used, paid_total, paid_used_or_held").eq("id", 1).maybeSingle().then(({ data }) => data && setSpots(data));
    void load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);

  const tier = spots ? foundingTier(spots) : null;
  useEffect(() => {
    if (tier === "discount") setPlan("founding_monthly");
  }, [tier]);

  const firstCharge = useMemo(() => fmtDate(new Date(Date.now() + TRIAL_DAYS * 86_400_000)), []);

  if (session_id) {
    return (
      <section className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-3xl font-bold">You're in</h1>
        <p className="mt-3 text-secondary-foreground">Your membership is set up. It can take a few seconds to show on Billing.</p>
        <Link to="/billing" className="mt-6 flex min-h-12 items-center justify-center rounded-2xl bg-primary font-semibold text-primary-foreground">Go to Billing</Link>
      </section>
    );
  }

  if (ready && !session) {
    return (
      <section className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-3xl font-bold">Checkout</h1>
        <p className="mt-3 text-secondary-foreground">Log in and get verified to pick a plan.</p>
        <Link to="/join" className="mt-6 flex min-h-12 items-center justify-center rounded-2xl bg-primary font-semibold text-primary-foreground">Log in</Link>
      </section>
    );
  }

  async function claimFree() {
    setBusy(true);
    setError(null);
    const r = await claimFreeFounding();
    setBusy(false);
    if ("error" in r) return setError(r.error ?? "Something went wrong.");
    await refresh();
    navigate({ to: "/billing" });
  }

  const options: { id: PaidPriceId; title: string; price: string; note: string; show: boolean }[] = [
    { id: "founding_monthly", title: "Founding Member", price: "$4.99/mo", note: "Locked in for life", show: tier === "discount" },
    { id: "lobby_monthly", title: "Monthly", price: "$9.99/mo", note: "Cancel anytime", show: true },
    { id: "lobby_yearly", title: "Annual", price: "$79/yr", note: "Save 34%", show: true },
  ];

  return (
    <section className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-3xl font-bold">Pick your plan</h1>
      <p className="mt-2 text-secondary-foreground">Every paid plan starts with a {TRIAL_DAYS}-day free trial.</p>

      {spots && (
        <div className="mt-6 rounded-2xl border border-primary/60 bg-primary/10 p-4" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Founding spots</p>
          <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
            <div><p className="text-muted-foreground">Free for life</p><p className="text-lg font-bold">{Math.max(spots.free_total - spots.free_used, 0)} of {spots.free_total} left</p></div>
            <div><p className="text-muted-foreground">$4.99/mo for life</p><p className="text-lg font-bold">{Math.max(spots.paid_total - spots.paid_used_or_held, 0)} of {spots.paid_total} left</p></div>
          </div>
        </div>
      )}

      {tier === "free" ? (
        <div className="mt-6 rounded-2xl border-2 border-primary bg-card p-5">
          <h2 className="text-xl font-semibold">You get a free Founding spot</h2>
          <p className="mt-1 text-secondary-foreground">Free for life, no card needed. Plus the Founding Member badge.</p>
          <FormError>{error}</FormError>
          <PrimaryButton className="mt-4" disabled={busy || !member?.verified} onClick={claimFree}>
            {member?.verified ? "Claim my free spot" : "Get verified first"}
          </PrimaryButton>
        </div>
      ) : (
        <>
          <div className="mt-6 space-y-3" role="radiogroup" aria-label="Plan">
            {options.filter((o) => o.show).map((o) => (
              <button
                key={o.id}
                role="radio"
                aria-checked={plan === o.id}
                disabled={open}
                onClick={() => setPlan(o.id)}
                className={cn("flex min-h-16 w-full items-center justify-between rounded-2xl border bg-card px-5 py-4 text-left", plan === o.id ? "border-2 border-primary" : "border-border")}
              >
                <span>
                  <span className="block font-semibold">{o.title}</span>
                  <span className="block text-sm text-muted-foreground">{o.note}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-display text-lg font-bold">{o.price}</span>
                  {plan === o.id && <Check className="h-5 w-5 text-primary" aria-hidden />}
                </span>
              </button>
            ))}
          </div>

          <dl className="mt-6 space-y-2 rounded-2xl border border-border bg-surface-2 p-5 text-sm">
            <div className="flex justify-between"><dt className="text-secondary-foreground">Due today</dt><dd className="font-semibold">$0.00</dd></div>
            <div className="flex justify-between"><dt className="text-secondary-foreground">First charge after {TRIAL_DAYS} days</dt><dd className="font-semibold">{PLANS[plan].label} on {firstCharge}</dd></div>
            <div className="flex justify-between"><dt className="text-secondary-foreground">On your statement</dt><dd className="font-semibold">LOBBY CHAT</dd></div>
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">A card is needed to start the trial. One trial per verified person. We email you 3 days before every charge. Cancel anytime on Billing.</p>

          <FormError>{error}</FormError>
          {!open ? (
            <PrimaryButton className="mt-5" disabled={!member?.verified} onClick={() => { setError(null); setOpen(true); }}>
              <Lock className="mr-2 h-4 w-4" aria-hidden />
              {member?.verified ? "Continue to card details" : "Get verified first"}
            </PrimaryButton>
          ) : (
            <div className="mt-5 overflow-hidden rounded-2xl bg-card p-2">
              <EmbeddedCheckoutProvider
                key={plan}
                stripe={getStripe()}
                options={{
                  fetchClientSecret: async () => {
                    const r = await createCheckoutSession({ data: { priceId: plan, returnUrl: `${window.location.origin}/checkout?session_id={CHECKOUT_SESSION_ID}`, environment: getStripeEnvironment() } });
                    if ("error" in r) { setError(r.error); setOpen(false); throw new Error(r.error); }
                    return r.clientSecret;
                  },
                }}
              >
                <EmbeddedCheckout />
              </EmbeddedCheckoutProvider>
            </div>
          )}
        </>
      )}
    </section>
  );
}
