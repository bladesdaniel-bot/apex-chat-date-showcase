import { describe, expect, it } from "vitest";
import { afterFailure, isLocked } from "../admin-lock";

const now = new Date("2026-01-01T00:00:00Z");

describe("staff login lockout", () => {
  it("does not lock after 4 failed tries", () => {
    expect(afterFailure(3, now).lockedUntil).toBeNull();
  });
  it("locks on the 5th failed try for 30 minutes", () => {
    const r = afterFailure(4, now);
    expect(r.lockedUntil).toBe("2026-01-01T00:30:00.000Z");
    expect(isLocked(r.lockedUntil, new Date("2026-01-01T00:29:00Z"))).toBe(true);
    expect(isLocked(r.lockedUntil, new Date("2026-01-01T00:31:00Z"))).toBe(false);
  });
});
