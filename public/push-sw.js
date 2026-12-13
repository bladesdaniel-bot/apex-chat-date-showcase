// Message alerts only. This worker never caches pages.
// Each alert gets its own tag so iPhones show a new banner with sound for every message
// (iPhones replace same-tag alerts silently and ignore renotify).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (_) {}
  const title = d.title || "Apex Chat";
  event.waitUntil(Promise.all([
    self.registration.showNotification(title, { body: d.body || "You have a new message", icon: "/icon-192.png", badge: "/icon-192.png", data: { url: d.url || "/messages" }, tag: (d.url || "msg") + "-" + Date.now(), renotify: true, silent: false, timestamp: Date.now() }),
    typeof d.badge === "number" && self.navigator.setAppBadge ? self.navigator.setAppBadge(d.badge).catch(() => {}) : null,
  ]));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/messages";
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ("focus" in c) { c.navigate(url); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
