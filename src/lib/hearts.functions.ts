import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { scanNote } from "./scam-shield";

/** Free for every verified member. Note is scam-scanned server-side. */
export const sendHeart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ toId: z.string().uuid(), note: z.string().trim().max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.toId === userId) return { ok: false as const, message: "That's you." };
    const { data: me } = await supabase.from("members").select("verified, status").eq("id", userId).single();
    const { data: canUse } = await supabase.rpc("is_verified_member", { _user_id: userId });
    if (!me || !canUse) return { ok: false as const, message: "Finish your ID check to send hearts." };
    const { data: blocked } = await supabase.rpc("is_blocked_between", { _a: userId, _b: data.toId });
    if (blocked) return { ok: false as const, message: "You can't send a heart to this member." };
    if (data.note) { const s = scanNote(data.note); if (!s.ok) return { ok: false as const, message: s.note }; }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: t } = await supabaseAdmin.from("members").select("verified, status").eq("id", data.toId).single();
    if (!t?.verified || t.status !== "active") return { ok: false as const, message: "This member isn't available." };
    const { error } = await supabaseAdmin.from("hearts")
      .upsert({ from_id: userId, to_id: data.toId, note: data.note || null, created_at: new Date().toISOString() });
    if (error) return { ok: false as const, message: "Heart didn't send. Try again." };
    return { ok: true as const };
  });
