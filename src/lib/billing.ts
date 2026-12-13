// Pure billing rules shared by the browser and server.
export type PaidPriceId = "founding_monthly" | "lobby_monthly" | "lobby_yearly";
export type PlanId = PaidPriceId | "founding_free";

export const TRIAL_DAYS = 14;
export const REMINDER_DAYS_BEFORE_CHARGE = 3;

export const PLANS: Record<PlanId, { name: string; priceCents: number; interval: "month" | "year" | null; label: string }> = {
  founding_free: { name: "Founding Member", priceCents: 0, interval: null, label: "Free for life" },
  founding_monthly: { name: "Founding Member", priceCents: 499, interval: "month", label: "$4.99/mo for life" },
  lobby_monthly: { name: "Monthly", priceCents: 999, interval: "month", label: "$9.99/mo" },
  lobby_yearly: { name: "Annual", priceCents: 7900, interval: "year", label: "$79/yr" },
};

export function isPaidPriceId(v: unknown): v is PaidPriceId {
  return v === "founding_monthly" || v === "lobby_monthly" || v === "lobby_yearly";
}

export type Spots = { free_total: number; free_used: number; paid_total: number; paid_used_or_held: number };

/** Which founding tier a new member can get right now. */
export function foundingTier(s: Spots): "free" | "discount" | "none" {
  if (s.free_used < s.free_total) return "free";
  if (s.paid_used_or_held < s.paid_total) return "discount";
  return "none";
}

/** Only Monthly and Annual can switch between each other; the change starts at next renewal. */
export function canSwitchPlan(from: string | null | undefined, to: string): boolean {
  return (from === "lobby_monthly" && to === "lobby_yearly") || (from === "lobby_yearly" && to === "lobby_monthly");
}

export function daysLeft(until: string | Date | null | undefined, now: Date = new Date()): number {
  if (!until) return 0;
  const ms = new Date(until).getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

export function statusLabel(
  sub: { status: string; trial_ends: string | null; cancel_at_period_end: boolean; current_period_end: string | null },
  now: Date = new Date(),
): string {
  if (sub.status === "trialing") {
    const d = daysLeft(sub.trial_ends, now);
    if (sub.cancel_at_period_end) return `Canceled, access ends in ${d} ${d === 1 ? "day" : "days"}`;
    return `Free trial, ${d} ${d === 1 ? "day" : "days"} left`;
  }
  if (sub.status === "active" && sub.cancel_at_period_end) {
    const d = daysLeft(sub.current_period_end, now);
    return `Canceled, access ends in ${d} ${d === 1 ? "day" : "days"}`;
  }
  if (sub.status === "active") return "Active";
  if (sub.status === "past_due") return "Payment failed, we'll retry";
  if (sub.status === "canceled") return "Paused";
  return "Not active";
}
