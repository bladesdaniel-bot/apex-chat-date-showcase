import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ header: vi.fn(), read: vi.fn(), upsert: vi.fn(), location: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({ middleware: () => ({ handler: (handler: unknown) => handler }) }) }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: mocks.header }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("../signup-network.server", () => ({ normalizeSignupIp: (ip: string | null) => ip, signupIpLocation: mocks.location }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: mocks.read }) }), upsert: mocks.upsert,
}) } }));
import { captureNextSignin } from "../signin-network.functions";
const capture = captureNextSignin as unknown as (input: { context: { userId: string }; data?: unknown }) => Promise<{ ok: boolean }>;

describe("next sign-in capture", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.header.mockReturnValue("198.51.100.42");
    mocks.read.mockResolvedValue({ data: null, error: null });
    mocks.upsert.mockResolvedValue({ error: null });
    mocks.location.mockResolvedValue({ city: "Nairobi", region: "Nairobi County", country: "Kenya" });
  });
  it("captures the next connection for an authenticated existing member with no caller-controlled identity or IP", async () => {
    expect(await capture({ context: { userId: "existing-member" }, data: { member_id: "someone-else", ip_address: "spoofed" } })).toEqual({ ok: true });
    expect(mocks.header).toHaveBeenCalledWith("cf-connecting-ip");
    expect(mocks.upsert).toHaveBeenCalledWith({ member_id: "existing-member", ip_address: "198.51.100.42", city: "Nairobi", region: "Nairobi County", country: "Kenya" }, { onConflict: "member_id", ignoreDuplicates: true });
  });
  it("preserves the captured next sign-in on later visits", async () => {
    mocks.read.mockResolvedValue({ data: { member_id: "existing-member" }, error: null });
    expect(await capture({ context: { userId: "existing-member" } })).toEqual({ ok: true });
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.location).not.toHaveBeenCalled();
  });
  it("does not invent a connection when the edge IP is unavailable", async () => {
    mocks.header.mockReturnValue(null);
    expect(await capture({ context: { userId: "existing-member" } })).toEqual({ ok: false });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("captures the IP even when approximate location cannot be resolved", async () => {
    mocks.location.mockResolvedValue({ city: null, region: null, country: null });
    expect(await capture({ context: { userId: "existing-member" } })).toEqual({ ok: true });
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ ip_address: "198.51.100.42", city: null }), expect.anything());
  });
});