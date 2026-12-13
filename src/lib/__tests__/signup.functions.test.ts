import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signUp: vi.fn(), upsert: vi.fn(), update: vi.fn(), location: vi.fn(), header: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({ inputValidator: () => ({ handler: (handler: unknown) => handler }) }),
}));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: mocks.header, getRequestUrl: () => "https://apexchatdate.com/join" }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { signUp: mocks.signUp } }) }));
vi.mock("../signup-network.server", () => ({ normalizeSignupIp: (ip: string | null) => ip, signupIpLocation: mocks.location }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => ({
  upsert: mocks.upsert,
  update: (value: unknown) => { mocks.update(value); return { eq: () => ({ eq: async () => ({ error: null }) }) }; },
}) } }));

import { signupWithNetwork } from "../signup.functions";

// The mock builder exposes the actual handler, not a simulated browser signup.
const signup = signupWithNetwork as unknown as (input: { data: {
  username: string; email: string; password: string; firstName: string; lastName: string;
  birthDate: string; gender: ""; lookingToMeet: ""; hereFor: "";
} }) => Promise<{ ok: boolean }>;
const data = { username: "private_signup", email: "signup@example.org", password: "ExamplePass123", firstName: "Test", lastName: "Member", birthDate: "1990-01-01", gender: "" as const, lookingToMeet: "" as const, hereFor: "" as const };

describe("signup capture handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.header.mockReturnValue("198.51.100.42");
    mocks.signUp.mockResolvedValue({ data: { user: { id: "auth-created-member", identities: [{}] } }, error: null });
    mocks.upsert.mockResolvedValue({ error: null });
    mocks.location.mockResolvedValue({ city: "Nairobi", region: "Nairobi County", country: "Kenya" });
  });
  it("records the original signup connection and worldwide location before confirmation", async () => {
    expect(await signup({ data })).toEqual({ ok: true });
    expect(mocks.header).toHaveBeenCalledWith("cf-connecting-ip");
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ member_id: "auth-created-member", ip_address: "198.51.100.42" }), { onConflict: "member_id", ignoreDuplicates: true });
    expect(mocks.update).toHaveBeenCalledWith({ city: "Nairobi", region: "Nairobi County", country: "Kenya" });
    expect(mocks.signUp).toHaveBeenCalledWith(expect.objectContaining({ options: expect.objectContaining({ emailRedirectTo: "https://apexchatdate.com/verify" }) }));
  });
  it("does not record a failed signup", async () => {
    mocks.signUp.mockResolvedValue({ data: { user: null }, error: { message: "Unable to sign up" } });
    expect((await signup({ data })).ok).toBe(false);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("does not change the signup connection on duplicate signup", async () => {
    mocks.signUp.mockResolvedValue({ data: { user: { id: "obfuscated", identities: [] } }, error: null });
    expect((await signup({ data })).ok).toBe(true);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});