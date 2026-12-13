import { describe, expect, it } from "vitest";
import { activeVerificationSteps, verificationSteps } from "../verification-steps";

describe("signup verification order", () => {
  it("asks for location and profile photo before ID verification", () => {
    expect(verificationSteps.map((step) => step.key)).toEqual(["contact", "location", "photo", "id", "selfie", "rules"]);
  });
  it("skips ID and selfie when the owner turns the ID check off", () => {
    expect(activeVerificationSteps(false).map((s) => s.key)).toEqual(["contact", "location", "photo", "rules"]);
  });
});
