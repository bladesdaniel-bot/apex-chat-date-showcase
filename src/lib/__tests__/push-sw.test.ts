import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

type Listener = (event: {
  data: { json: () => unknown };
  waitUntil: (promise: Promise<unknown>) => void;
}) => void;

describe("closed-app message alerts", () => {
  it("shows the message and sets the app badge to the supplied unread count", async () => {
    const listeners = new Map<string, Listener>();
    const showNotification = vi.fn(() => Promise.resolve());
    const setAppBadge = vi.fn(() => Promise.resolve());
    const self = {
      addEventListener: (name: string, listener: Listener) => listeners.set(name, listener),
      registration: { showNotification },
      navigator: { setAppBadge },
    };
    const source = readFileSync("public/push-sw.js", "utf8");
    vm.runInNewContext(source, { self, Promise, Date });

    const push = listeners.get("push");
    expect(push).toBeDefined();
    let delivery: Promise<unknown> | undefined;
    push!({
      data: { json: () => ({ title: "Jordan", body: "Hello", url: "/messages/123", badge: 3 }) },
      waitUntil: (promise) => { delivery = promise; },
    });
    await delivery;

    expect(setAppBadge).toHaveBeenCalledWith(3);
    expect(showNotification).toHaveBeenCalledWith("Jordan", expect.objectContaining({
      body: "Hello",
      silent: false,
      data: { url: "/messages/123" },
    }));
  });
});
