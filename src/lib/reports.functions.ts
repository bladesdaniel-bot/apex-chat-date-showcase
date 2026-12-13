import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ReportLine = { id: string; sender: string; sender_id: string; body: string; kind: "text" | "photo" | "voice"; status: string; created_at: string; reported: boolean };

/** Staff-only list of member reports (RLS: is_staff). */
export const listReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase;
    const { data: staff } = await db.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Forbidden");
    const { data } = await db
      .from("reports")
      .select("id, reporter_id, reported_id, reason, notes, desired_outcome, location, message_ids, resolved, created_at")
      .order("created_at", { ascending: false })
      .limit(200);
    const rows = data ?? [];
    const ids = [...new Set(rows.flatMap((r) => [r.reporter_id, r.reported_id]))];
    const names: Record<string, string> = {};
    const statuses: Record<string, string> = {};
    if (ids.length) {
      const { data: ms } = await db.from("members").select("id, username, status").in("id", ids);
      for (const m of ms ?? []) { names[m.id] = m.username; statuses[m.id] = m.status; }
    }
    const roomIds = [...new Set(rows.map((r) => r.location?.startsWith("room:") ? r.location.slice(5) : null).filter(Boolean))] as string[];
    const roomNames: Record<string, string> = {};
    if (roomIds.length) {
      const { data: rs } = await db.from("rooms").select("id, name").in("id", roomIds);
      for (const r of rs ?? []) roomNames[r.id] = r.name;
    }
    return rows.map((r) => {
      const loc = r.location ?? "";
      const place = loc.startsWith("room:") ? `Room: ${roomNames[loc.slice(5)] ?? "chat room"}` : loc.startsWith("chat:") ? "Private chat" : loc === "members" ? "Profile (Members page)" : loc || "Unknown place";
      return { ...r, place, reporter: names[r.reporter_id] ?? "Member", reported: names[r.reported_id] ?? "Member", reported_status: statuses[r.reported_id] ?? "unknown" };
    });
  });

/** Staff-only: the full conversation behind a report. */
export const getReportChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (!staff) throw new Error("Forbidden");
    const { data: rep } = await context.supabase.from("reports").select("reporter_id, reported_id, location, message_ids, created_at").eq("id", data.id).maybeSingle();
    if (!rep) throw new Error("Report not found");
    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
    const flagged = new Set(rep.message_ids ?? []);
    const loc = rep.location ?? "";
    let raw: any[] = [];
    let title = "";
    if (loc.startsWith("room:")) {
      const roomId = loc.slice(5);
      // Window of room messages around the report time (up to 2 hours before, 30 min after).
      const at = new Date(rep.created_at).getTime();
      const { data: ms } = await admin.from("messages").select("id, sender_id, body, image_path, audio_path, status, created_at")
        .eq("room_id", roomId).gte("created_at", new Date(at - 2 * 3600e3).toISOString()).lte("created_at", new Date(at + 1800e3).toISOString())
        .order("created_at", { ascending: true }).limit(300);
      raw = ms ?? []; title = "Room chat around the time of the report";
    } else {
      let chatId = loc.startsWith("chat:") ? loc.slice(5) : null;
      if (!chatId) {
        const a = rep.reporter_id, b = rep.reported_id;
        const { data: c } = await admin.from("chats").select("id").or(`and(member_a.eq.${a},member_b.eq.${b}),and(member_a.eq.${b},member_b.eq.${a})`).order("started_at", { ascending: false }).limit(1).maybeSingle();
        chatId = c?.id ?? null;
      }
      if (chatId) {
        const { data: ms } = await admin.from("chat_messages").select("id, sender_id, body, image_path, audio_path, status, created_at")
          .eq("chat_id", chatId).order("created_at", { ascending: true }).limit(500);
        raw = ms ?? []; title = "Full private chat between them";
      } else title = "They have no private chat.";
    }
    const senders = [...new Set(raw.map((m) => m.sender_id))];
    const names: Record<string, string> = {};
    if (senders.length) {
      const { data: ms } = await admin.from("members").select("id, username").in("id", senders);
      for (const m of ms ?? []) names[m.id] = m.username;
    }
    const lines: ReportLine[] = raw.map((m) => ({
      id: m.id, sender_id: m.sender_id, sender: names[m.sender_id] ?? "Member", body: m.body ?? "",
      kind: m.image_path ? "photo" : m.audio_path ? "voice" : "text", status: m.status, created_at: m.created_at, reported: flagged.has(m.id),
    }));
    return { title, lines };
  });

export const resolveReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; resolved: boolean }) => z.object({ id: z.string().uuid(), resolved: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("reports").update({ resolved: data.resolved }).eq("id", data.id);
    if (error) throw new Error("Couldn't update report");
    return { ok: true };
  });
