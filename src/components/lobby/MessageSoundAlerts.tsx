import { useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  scheduleMessageChime,
  shouldSoundForChatRequest,
  shouldSoundForPrivateMessage,
  type ChatRequestAlertRow,
  type MessageAlertRow,
} from "@/lib/message-alerts";

type AudioContextWindow = Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext };

/** Global private-message sounds. Room messages deliberately never use this channel. */
export function MessageSoundAlerts() {
  const { user } = useAuth();
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    const unlock = () => {
      try {
        const Context = window.AudioContext || (window as AudioContextWindow).webkitAudioContext;
        if (!Context) return;
        audio.current ??= new Context();
        void audio.current.resume().catch(() => {});
      } catch { /* Sound is unavailable in this browser. */ }
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      void audio.current?.close().catch(() => {});
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const refreshUnread = () => window.dispatchEvent(new Event("dm-refresh"));
    const sound = () => {
      const context = audio.current;
      if (!context || context.state !== "running") return;
      scheduleMessageChime(context);
    };
    const channel = supabase.channel(`private-alerts-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, (payload) => {
        refreshUnread();
        if (shouldSoundForPrivateMessage(payload.new as MessageAlertRow, user.id)) sound();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_messages" }, refreshUnread)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "chat_messages" }, refreshUnread)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_requests", filter: `to_id=eq.${user.id}` }, (payload) => {
        if (shouldSoundForChatRequest(payload.new as ChatRequestAlertRow, user.id)) sound();
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user]);

  return null;
}
