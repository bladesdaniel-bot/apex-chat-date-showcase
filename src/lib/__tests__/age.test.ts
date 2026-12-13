import { describe, it, expect, vi } from "vitest";
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { ageFrom } from "../members.functions";
describe("ageFrom", () => {
  it("counts birthday not yet reached", () => expect(ageFrom("1990-12-01", new Date("2026-11-13T00:00:00Z"))).toBe(35));
  it("counts birthday passed", () => expect(ageFrom("1990-11-01", new Date("2026-11-13T00:00:00Z"))).toBe(36));
  it("hides missing birth date", () => expect(ageFrom(null)).toBeNull());
});
