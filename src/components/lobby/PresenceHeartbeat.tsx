import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

// Live set of member ids connected right now (Realtime presence).
let onlineIds = new Set<string>();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export function useOnlineIds() {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => onlineIds,
    () => onlineIds,
  );
}

/** Keeps "last active" fresh and joins live presence so dots flip green/red within seconds. */
export function PresenceHeartbeat() {
  const { user } = useAuth();
  useEffect(() => {
    const channel = supabase.channel("site-online", { config: { presence: { key: user?.id ?? `guest-${Math.random().toString(36).slice(2)}` } } });
    channel
      .on("presence", { event: "sync" }, () => {
        onlineIds = new Set(Object.keys(channel.presenceState()).filter((k) => !k.startsWith("guest-")));
        emit();
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED" && user && !document.hidden) void channel.track({ at: Date.now() });
      });

    if (!user) return () => { void supabase.removeChannel(channel); };

    const ping = () => {
      if (document.hidden) return;
      void supabase.from("members").update({ last_active: new Date().toISOString() }).eq("id", user.id);
    };
    const goOffline = () => {
      void channel.untrack();
      void supabase.from("members").update({ last_active: new Date(Date.now() - 10 * 60 * 1000).toISOString() }).eq("id", user.id);
    };
    ping();
    const t = setInterval(ping, 15_000);
    const vis = () => {
      if (document.hidden) goOffline();
      else { ping(); void channel.track({ at: Date.now() }); }
    };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", goOffline);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", goOffline);
      void supabase.removeChannel(channel);
    };
  }, [user]);
  return null;
}
