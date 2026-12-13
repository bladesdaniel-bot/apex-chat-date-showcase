import { describe, expect, it } from "vitest";
import { showMaintenance } from "../maintenance";

describe("maintenance access", () => {
  it("keeps normal pages open when maintenance is off", () => {
    expect(showMaintenance(false, false, "/messages")).toBe(false);
  });
  it("replaces public and member pages when maintenance is on", () => {
    for (const path of ["/", "/join", "/members", "/rooms", "/messages/chat", "/verify", "/admin"]) {
      expect(showMaintenance(true, false, path)).toBe(true);
    }
  });
  it("preserves staff access to all pages while maintenance is on", () => {
    expect(showMaintenance(true, true, "/admin")).toBe(false);
    expect(showMaintenance(true, true, "/rooms")).toBe(false);
  });
  it("preserves only the exact staff sign-in page for signed-out people", () => {
    expect(showMaintenance(true, false, "/admin/login")).toBe(false);
    expect(showMaintenance(true, false, "/admin/login/")).toBe(false);
    expect(showMaintenance(true, false, "/admin/login-other")).toBe(true);
    expect(showMaintenance(true, false, "/admin/login/private")).toBe(true);
  });
});