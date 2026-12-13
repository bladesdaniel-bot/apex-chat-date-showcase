import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ single: vi.fn(), update: vi.fn(), eq: vi.fn(), rpc: vi.fn(), insert: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({ middleware: () => ({ inputValidator: () => ({ handler: (handler: unknown) => handler }), handler: (handler: unknown) => handler }) }),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => ({ insert: mocks.insert }) } }));

import { getLocationPrivacy, setMyLocationPrivacy, setLocationPrivacyAvailability } from "../location-privacy.functions";

const context = { userId: "signed-in-member", supabase: {
  from: () => ({ select: () => ({ eq: () => ({ single: mocks.single }) }), update: (value: unknown) => { mocks.update(value); return { eq: mocks.eq }; } }),
  rpc: mocks.rpc,
} };
const setMine = setMyLocationPrivacy as unknown as (input: { data: { hidden: boolean }; context: typeof context }) => Promise<{ hidden: boolean }>;
const setFeature = setLocationPrivacyAvailability as unknown as (input: { data: { enabled: boolean }; context: typeof context }) => Promise<{ enabled: boolean }>;
const getMine = getLocationPrivacy as unknown as (input: { context: typeof context }) => Promise<{ enabled: boolean; hidden: boolean }>;

describe("location privacy handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.single.mockResolvedValue({ data: { location_hiding_enabled: true }, error: null });
    mocks.eq.mockResolvedValue({ error: null });
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    mocks.insert.mockResolvedValue({ error: null });
  });
  it("writes only the signed-in member's hiding choice", async () => {
    expect(await setMine({ data: { hidden: true }, context })).toEqual({ hidden: true });
    expect(mocks.update).toHaveBeenCalledWith({ location_hidden: true });
    expect(mocks.eq).toHaveBeenCalledWith("id", "signed-in-member");
  });
  it("does not reveal an existing hidden location while feature availability is off", async () => {
    mocks.single.mockResolvedValue({ data: { location_hiding_enabled: false }, error: null });
    await expect(setMine({ data: { hidden: false }, context })).rejects.toThrow("existing choice is unchanged");
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("denies non-owner staff and ordinary members the global switch", async () => {
    await expect(setFeature({ data: { enabled: false }, context })).rejects.toThrow("Only the owner");
    expect(mocks.rpc).toHaveBeenCalledWith("has_staff_role", { _user_id: "signed-in-member", _role: "owner" });
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("lets the owner disable changes without updating any member location", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    expect(await setFeature({ data: { enabled: false }, context })).toEqual({ enabled: false });
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({ location_hiding_enabled: false });
    expect(mocks.eq).toHaveBeenCalledWith("id", true);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ action: "location_privacy_availability", details: { enabled: false } }));
  });
  it("returns only the signed-in choice and availability, not captured locations", async () => {
    mocks.single.mockResolvedValueOnce({ data: { location_hiding_enabled: false }, error: null })
      .mockResolvedValueOnce({ data: { location_hidden: true }, error: null });
    expect(await getMine({ context })).toEqual({ enabled: false, hidden: true });
  });
});