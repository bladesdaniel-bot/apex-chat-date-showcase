import { describe, it, expect } from "vitest";
import { ageOn } from "./age";
const now = new Date("2026-11-14T00:00:00Z");
describe("sign-up age", () => {
  it("is 18 on the 18th birthday", () => expect(ageOn("2008-11-14", now)).toBe(18));
  it("is 17 the day before", () => expect(ageOn("2008-11-15", now)).toBe(17));
});
