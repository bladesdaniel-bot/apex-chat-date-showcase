import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { savePushSubscription } from "@/lib/push.functions";
import { VAPID_PUBLIC_KEY } from "@/lib/push";

function keyBytes(b64: string) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/** True when the device's saved alerts key matches the current one. */
function sameKey(saved: ArrayBuffer | null, current: Uint8Array) {
  if (!saved) return false;
  const a = new Uint8Array(saved);
  return a.length === current.length && a.every((v, i) => v === current[i]);
}

type SaveSubscription = (args: { data: { endpoint: string; p256dh: string; auth: string } }) => Promise<unknown>;

async function registerThisDevice(save: SaveSubscription) {
  const reg = await navigator.serviceWorker.register("/push-sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const appKey = keyBytes(VAPID_PUBLIC_KEY);
  let sub = await reg.pushManager.getSubscription();
  // If this device signed up with an older alerts key, sign it up again with the current one.
  if (sub && !sameKey(sub.options.applicationServerKey, appKey)) { await sub.unsubscribe(); sub = null; }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey });
  const j = sub.toJSON();
  if (!j.endpoint || !j.keys?.["p256dh"] || !j.keys["auth"]) throw new Error("Incomplete push subscription");
  await save({ data: { endpoint: j.endpoint, p256dh: j.keys["p256dh"], auth: j.keys["auth"] } });
}

export function AlertsButton({ compact = false }: { compact?: boolean }) {
  const save = useServerFn(savePushSubscription);
  const [state, setState] = useState<"hidden" | "off" | "on" | "ios-install">("hidden");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    if (ios && !standalone) { setState("ios-install"); return; }
    if (!supported) { setState("hidden"); return; }
    if (Notification.permission !== "granted") { setState("off"); return; }
    void registerThisDevice(save)
      .then(() => { if (active) setState("on"); })
      .catch(() => { if (active) setState("off"); });
    return () => { active = false; };
    // Device registration runs once when this control mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state === "hidden") return null;
  if (state === "ios-install") return compact ? null : <p className="px-2 text-center text-xs text-muted-foreground">Add the app to your home screen to get message alerts.</p>;

  const enable = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { toast.error("Alerts are off. Turn them on in your device settings."); return; }
      await registerThisDevice(save);
      setState("on");
      toast.success("Message alerts are on for this device.");
    } catch {
      toast.error("Couldn't turn on alerts. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const label = state === "on" ? "Message alerts on" : "Turn on message alerts";
  return (
    <button
      type="button"
      onClick={enable}
      disabled={busy}
      aria-label={label}
      title={label}
      className={compact
        ? "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-strong text-secondary-foreground hover:text-foreground disabled:opacity-50"
        : "flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border-strong font-medium disabled:opacity-50"}
    >
      <Bell className={`h-4 w-4 ${state === "on" ? "text-primary" : ""}`} aria-hidden />
      {!compact && label}
    </button>
  );
}
