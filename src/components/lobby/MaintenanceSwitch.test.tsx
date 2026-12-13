import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MaintenanceSwitch } from "./MaintenanceSwitch";

const mocks = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => mocks.save }));
vi.mock("@/lib/maintenance.functions", () => ({ setMaintenanceMode: {} }));
vi.mock("@/hooks/use-maintenance", () => ({
  maintenanceKey: ["maintenance-status"],
  useMaintenance: () => useQuery({ queryKey: ["maintenance-status"], queryFn: () => false, staleTime: Infinity }),
}));

function mount(enabled: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData(["maintenance-status"], enabled);
  render(<QueryClientProvider client={client}><MaintenanceSwitch /></QueryClientProvider>);
  return client;
}

describe("maintenance switch actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.save.mockImplementation(async ({ data }: { data: { enabled: boolean } }) => data);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("does not turn maintenance on when the owner cancels", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    mount(false);
    fireEvent.click(screen.getByRole("switch", { name: "Maintenance mode" }));
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("sends the confirmed on setting", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mount(false);
    fireEvent.click(screen.getByRole("switch", { name: "Maintenance mode" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ data: { enabled: true } }));
  });
  it("lets the owner turn maintenance off without another confirmation", async () => {
    const confirm = vi.spyOn(window, "confirm");
    mount(true);
    fireEvent.click(screen.getByRole("switch", { name: "Maintenance mode" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ data: { enabled: false } }));
    expect(confirm).not.toHaveBeenCalled();
  });
});