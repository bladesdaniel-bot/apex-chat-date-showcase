import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const MAX_VOICE_SECONDS = 60;

/** Checks the path belongs to the sender's own folder in voice-notes. */
export function isOwnVoicePath(path: string, userId: string) {
  return path.startsWith(`${userId}/`) && !path.includes("..") && path.length < 200;
}

/** Signed play link, only if the caller can already see the message under RLS. */
export const getVoiceUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ kind: z.enum(["room", "dm"]), id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const table = data.kind === "room" ? "messages" : "chat_messages";
    const { data: row } = await context.supabase.from(table).select("audio_path").eq("id", data.id).maybeSingle();
    if (!row?.audio_path) return { url: null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: s } = await supabaseAdmin.storage.from("voice-notes").createSignedUrl(row.audio_path, 600);
    return { url: s?.signedUrl ?? null };
  });

/** Signed photo link, only if the caller can already see the message under RLS. */
export const getImageUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ kind: z.enum(["room", "dm"]), id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const table = data.kind === "room" ? "messages" : "chat_messages";
    const { data: row } = await context.supabase.from(table).select("image_path").eq("id", data.id).maybeSingle();
    if (!row?.image_path) return { url: null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: s } = await supabaseAdmin.storage.from("chat-images").createSignedUrl(row.image_path, 3600);
    return { url: s?.signedUrl ?? null };
  });
