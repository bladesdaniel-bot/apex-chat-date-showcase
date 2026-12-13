import { describe, expect, it } from "vitest";
import { checkMemberAction, memberActionPatch, validatePersonalApproval } from "../admin-member-policy";

const now = new Date("2026-11-24T20:03:00Z");
describe("owner profile controls", () => {
  it("allows the owner to restore their own team account", () => {
    expect(() => checkMemberAction(true, true, "restore")).not.toThrow();
    expect(memberActionPatch("restore")).toEqual({ status: "active" });
  });
  it("does not let other staff use owner controls", () => {
    expect(() => checkMemberAction(false, false, "approve")).toThrow("Only the owner");
  });
  it("protects team accounts from destructive profile actions", () => {
    for (const action of ["hold", "suspend", "ban"] as const) expect(() => checkMemberAction(true, true, action)).toThrow();
  });
  it("lets a personal approval verify and activate without uploaded ID", () => {
    expect(validatePersonalApproval("2004-11-24", true, now)).toBe("2004-11-24");
    expect(memberActionPatch("approve")).toEqual({ status: "active", verified: true });
  });
  it("requires the owner to attest to identity and age", () => {
    expect(() => validatePersonalApproval("2004-11-24", false, now)).toThrow("personally know");
  });
  it("rejects a minor even with personal attestation", () => {
    expect(() => validatePersonalApproval("2008-11-25", true, now)).toThrow("18 or older");
  });
  it("allows approval on the eighteenth birthday", () => {
    expect(validatePersonalApproval("2008-11-24", true, now)).toBe("2008-11-24");
  });
  it("rejects missing or impossible birth dates", () => {
    expect(() => validatePersonalApproval(undefined, true, now)).toThrow();
    expect(() => validatePersonalApproval("2000-02-31", true, now)).toThrow();
  });
  it("restoring alone never bypasses verification", () => {
    expect(memberActionPatch("restore")).not.toHaveProperty("verified");
  });
});