import { describe, expect, it } from "vitest";
import { memberLocation, requireLocationPrivacyEnabled, requireLocationPrivacyOwner } from "../location-privacy";

describe("location privacy rules", () => {
  const captured = { city: "Nairobi", state: "Kenya", show_city_or_state: "city", location_hidden: true };
  it("hides city, state and distance from members without changing the captured location", () => {
    expect(memberLocation(captured, 12)).toEqual({ city: null, state: null, miles: null });
    expect(captured.city).toBe("Nairobi");
    expect(captured.state).toBe("Kenya");
  });
  it("keeps normal city and rounded distance when the member shares location", () => {
    expect(memberLocation({ ...captured, location_hidden: false }, 12)).toEqual({ city: "Nairobi", state: "Kenya", miles: 12 });
  });
  it("still honors state-only display when location is visible", () => {
    expect(memberLocation({ ...captured, location_hidden: false, show_city_or_state: "state" }, 12)).toEqual({ city: null, state: "Kenya", miles: 12 });
  });
  it("blocks changes when the dashboard switch is off", () => {
    expect(() => requireLocationPrivacyEnabled(false)).toThrow("existing choice is unchanged");
    expect(() => requireLocationPrivacyEnabled(true)).not.toThrow();
  });
  it("only lets the owner change feature availability", () => {
    expect(() => requireLocationPrivacyOwner(false)).toThrow("Only the owner");
    expect(() => requireLocationPrivacyOwner(true)).not.toThrow();
  });
});