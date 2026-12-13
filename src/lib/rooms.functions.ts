import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { scanMessage } from "./scam-shield";
import { isOwnVoicePath, MAX_VOICE_SECONDS } from "./voice.functions";

/** Every room message goes through here: permission check, scam shield, then insert. */
export const postRoomMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ roomId: z.string().uuid(), body: z.string().trim().max(500).default(""), audioPath: z.string().optional(), audioSeconds: z.number().int().min(1).max(MAX_VOICE_SECONDS).optional(), imagePath: z.string().optional() })
      .refine((d) => d.body.length > 0 || (d.audioPath && d.audioSeconds) || d.imagePath, "Empty message").parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: allowed, error } = await supabase.rpc("can_post_in_room", { _user_id: userId, _room_id: data.roomId });
    if (error) throw new Error("Could not check this room. Try again.");
    if (!allowed) return { status: "denied" as const, message: "You can't post in this room." };

    if (data.audioPath && !isOwnVoicePath(data.audioPath, userId)) return { status: "denied" as const, message: "Voice note didn't send." };
    if (data.imagePath && !isOwnVoicePath(data.imagePath, userId)) return { status: "denied" as const, message: "Photo didn't send." };
    const scan = scanMessage(data.body);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error: insErr } = await supabaseAdmin
      .from("messages")
      .insert({ room_id: data.roomId, sender_id: userId, body: data.body, audio_path: data.audioPath ?? null, audio_seconds: data.audioPath ? (data.audioSeconds ?? null) : null, image_path: data.imagePath ?? null, status: scan.ok ? "posted" : "held" })
      .select("id")
      .single();
    if (insErr) throw new Error("Message didn't send. Try again.");

    if (!scan.ok) {
      await supabaseAdmin.from("flags").insert({
        member_id: userId,
        type: "scam",
        risk: "medium",
        details: { message_id: row.id, room_id: data.roomId, reason: scan.reason },
      });
      return {
        status: "held" as const,
        message: "Held for a moderator to check. Apex Chat Date doesn't allow money talk, links or moving off-site.",
      };
    }
    return { status: "posted" as const, id: row.id };
  });
