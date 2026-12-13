import { describe, expect, it } from "vitest";
import { replyTime } from "../support";
describe("support reply times", () => {
  it("Safety: a few hours", () => expect(replyTime("Safety")).toBe("a few hours"));
  it("Billing: 24 hours", () => expect(replyTime("Billing")).toBe("24 hours"));
  it("Verification: 24 hours", () => expect(replyTime("Verification")).toBe("24 hours"));
  it("Something's broken: 48 hours", () => expect(replyTime("Something's broken")).toBe("48 hours"));
});
