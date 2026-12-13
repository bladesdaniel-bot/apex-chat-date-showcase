import { describe, expect, it } from "vitest";
import { canSwitchPlan, foundingTier, PLANS, statusLabel, TRIAL_DAYS } from "../billing";

describe("billing rules", () => {
  it("first 200 are free", () => {
    expect(foundingTier({ free_total: 200, free_used: 199, paid_total: 300, paid_used_or_held: 0 })).toBe("free");
  });
  it("next 300 get $4.99", () => {
    expect(foundingTier({ free_total: 200, free_used: 200, paid_total: 300, paid_used_or_held: 299 })).toBe("discount");
    expect(PLANS.founding_monthly.priceCents).toBe(499);
  });
  it("then $9.99/mo or $79/yr", () => {
    expect(foundingTier({ free_total: 200, free_used: 200, paid_total: 300, paid_used_or_held: 300 })).toBe("none");
    expect(PLANS.lobby_monthly.priceCents).toBe(999);
    expect(PLANS.lobby_yearly.priceCents).toBe(7900);
  });
  it("trial is 14 days", () => expect(TRIAL_DAYS).toBe(14));
  it("only monthly and annual can switch", () => {
    expect(canSwitchPlan("lobby_monthly", "lobby_yearly")).toBe(true);
    expect(canSwitchPlan("founding_monthly", "lobby_yearly")).toBe(false);
  });
  it("shows days left in trial", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    expect(statusLabel({ status: "trialing", trial_ends: "2026-01-15T00:00:00Z", cancel_at_period_end: false, current_period_end: null }, now)).toBe("Free trial, 14 days left");
  });
});
