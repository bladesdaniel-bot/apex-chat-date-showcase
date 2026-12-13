import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), update: vi.fn(), eq: vi.fn(), single: vi.fn(), insert: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({ middleware: () => ({ inputValidator: () => ({ handler: (handler: unknown) => handler }) }) }),
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => ({ insert: mocks.insert }) } }));
import { setMaintenanceMode } from "../maintenance.functions";

const context = {
  userId: "signed-in-caller",
  supabase: {
    rpc: mocks.rpc,
    from: () => ({ update: (value: unknown) => {
      mocks.update(value);
      return { eq: (column: string, value: boolean) => {
        mocks.eq(column, value);
        return { select: () => ({ single: mocks.single }) };
      } };
    } }),
  },
};
const save = setMaintenanceMode as unknown as (input: { data: { enabled: boolean }; context: typeof context }) => Promise<{ enabled: boolean }>;

describe("maintenance owner control", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.single.mockResolvedValue({ data: { enabled: true }, error: null });
    mocks.insert.mockResolvedValue({ error: null });
  });
  it("denies non-owner callers before any setting changes", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    await expect(save({ data: { enabled: true }, context })).rejects.toThrow("Only the owner");
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith("has_staff_role", { _user_id: "signed-in-caller", _role: "owner" });
  });
  it("denies changes if the owner check fails", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: { message: "Unavailable" } });
    await expect(save({ data: { enabled: true }, context })).rejects.toThrow("Only the owner");
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("lets the owner enable maintenance and records the authenticated actor", async () => {
    expect(await save({ data: { enabled: true }, context })).toEqual({ enabled: true });
    expect(mocks.update).toHaveBeenCalledWith({ enabled: true, updated_at: expect.any(String) });
    expect(mocks.eq).toHaveBeenCalledWith("id", true);
    expect(mocks.insert).toHaveBeenCalledWith({ actor_id: "signed-in-caller", action: "maintenance_mode", details: { enabled: true } });
  });
  it("lets the owner reopen the site", async () => {
    mocks.single.mockResolvedValue({ data: { enabled: false }, error: null });
    expect(await save({ data: { enabled: false }, context })).toEqual({ enabled: false });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
  });
  it("does not report success for a missing settings row", async () => {
    mocks.single.mockResolvedValue({ data: null, error: null });
    await expect(save({ data: { enabled: true }, context })).rejects.toThrow("Couldn't change maintenance");
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});