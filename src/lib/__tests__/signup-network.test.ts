import { describe, expect, it } from "vitest";
import { normalizeSignupIp, signupIpLocation } from "../signup-network.server";
import { isNewSignup, signupRequestSchema } from "../signup-policy";

describe("signup network", () => {
  it("accepts IPv4 and IPv6 signup connections", () => {
    expect(normalizeSignupIp("198.51.100.42")).toBe("198.51.100.42");
    expect(normalizeSignupIp("2001:db8::42")).toBe("2001:db8::42");
  });
  it("does not turn missing or invalid addresses into clickable IPs", () => {
    expect(normalizeSignupIp(undefined)).toBeNull();
    expect(normalizeSignupIp("javascript:alert(1)")).toBeNull();
    expect(normalizeSignupIp("999.999.999.999")).toBeNull();
  });
  it("never overwrites signup data for obfuscated duplicate accounts", () => {
    expect(isNewSignup({ identities: [] })).toBe(false);
    expect(isNewSignup(null)).toBe(false);
    expect(isNewSignup({ identities: [{}] })).toBe(true);
  });
  it("cannot accept a caller-supplied IP or target identity", () => {
    const parsed = signupRequestSchema.parse({ username: "networktest", email: "network@example.org", password: "ExamplePass123", firstName: "Test", lastName: "Member", birthDate: "1990-01-01", gender: "", lookingToMeet: "", hereFor: "", memberId: "victim", ip_address: "198.51.100.42" });
    expect(parsed).not.toHaveProperty("memberId");
    expect(parsed).not.toHaveProperty("ip_address");
  });
  it("keeps unknown IP locations unknown rather than inventing a place", async () => {
    expect(await signupIpLocation(null)).toEqual({ city: null, region: null, country: null });
  });
});