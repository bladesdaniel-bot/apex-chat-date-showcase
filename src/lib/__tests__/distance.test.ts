import { describe, expect, it } from "vitest";
import { distanceLabel, milesBetween, roundMiles } from "../distance";

describe("member distance", () => {
  it("measures Dallas to Austin at about 182 miles", () => {
    expect(roundMiles(milesBetween(32.7767, -96.797, 30.2672, -97.7431))).toBeGreaterThanOrEqual(180);
    expect(roundMiles(milesBetween(32.7767, -96.797, 30.2672, -97.7431))).toBeLessThanOrEqual(184);
  });
  it("never shows less than 1 mile", () => {
    expect(roundMiles(0.05)).toBe(1);
    expect(distanceLabel(1)).toBe("Less than 1 mile away");
    expect(distanceLabel(12)).toBe("12 miles away");
  });
});
