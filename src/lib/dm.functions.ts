import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { scanDM, UNLOCK_MS } from "./scam-shield";
import { mustWaitForReply } from "./dm-limit";
import { isOwnVoicePath, MAX_VOICE_SECONDS } from "./voice.functions";

/** Every private message is scanned here before it posts. */
export const sendDM = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ chatId: z.string().uuid(), body: z.string().trim().max(1000).default(""), audioPath: z.string().optional(), audioSeconds: z.number().int().min(1).max(MAX_VOICE_SECONDS).optional(), imagePath: z.string().optional() })
    .refine((d) => d.body.length > 0 || (d.audioPath && d.audioSeconds) || d.imagePath, "Empty message").parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: chat } = await supabase.from("chats").select("id, member_a, member_b, started_at, ended_at").eq("id", data.chatId).maybeSingle();
    if (!chat) return { status: "denied" as const, message: "Chat not found." };
    if (chat.ended_at) return { status: "denied" as const, message: "This chat has ended." };
    const other = chat.member_a === userId ? chat.member_b : chat.member_a;
    const { data: blocked } = await supabase.rpc("is_blocked_between", { _a: userId, _b: other });
    if (blocked) return { status: "denied" as const, message: "This chat has ended." };
    const { supabaseAdmin: adm } = await import("@/integrations/supabase/client.server");
    const { data: replies } = await adm.from("chat_messages").select("sender_id").eq("chat_id", chat.id).neq("sender_id", userId).limit(1);
    const { data: mine } = replies?.length ? { data: [] } : await adm.from("chat_messages").select("sender_id").eq("chat_id", chat.id).eq("sender_id", userId).limit(2);
    if (mustWaitForReply([...(replies ?? []), ...(mine ?? [])], userId)) return { status: "denied" as const, message: "You've sent 2 messages. Wait for their first reply before sending more." };
    const unlocked = Date.now() - new Date(chat.started_at).getTime() >= UNLOCK_MS;
    if (data.audioPath && !isOwnVoicePath(data.audioPath, userId)) return { status: "denied" as const, message: "Voice note didn't send." };
    if (data.imagePath && !isOwnVoicePath(data.imagePath, userId)) return { status: "denied" as const, message: "Photo didn't send." };
    const scan = scanDM(data.body, unlocked);
    if (scan.kind === "blocked") return { status: "blocked" as const, message: scan.note };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin.from("chat_messages").insert({
      chat_id: chat.id, sender_id: userId, body: data.body, audio_path: data.audioPath ?? null, audio_seconds: data.audioPath ? (data.audioSeconds ?? null) : null, image_path: data.imagePath ?? null,
      status: scan.kind === "held" ? "held" : "posted", offsite: scan.kind === "ok" && scan.offsite,
    }).select("id").single();
    if (error) throw new Error("Message didn't send. Try again.");
    await supabase.from("members").update({ last_active: new Date().toISOString() }).eq("id", userId);
    if (scan.kind === "held") {
      await supabaseAdmin.from("flags").insert({ member_id: userId, type: "scam", risk: "medium", details: { chat_message_id: row.id, chat_id: chat.id, reason: "money talk" } });
      return { status: "held" as const, message: scan.note };
    }
    const { data: me } = await supabaseAdmin.from("members").select("username").eq("id", userId).maybeSingle();
    const { data: theirChats } = await supabaseAdmin.from("chats").select("id").or(`member_a.eq.${other},member_b.eq.${other}`).is("ended_at", null);
    const { count: unreadCount } = await supabaseAdmin.from("chat_messages").select("id", { count: "exact", head: true }).in("chat_id", (theirChats ?? []).map((c) => c.id)).neq("sender_id", other).is("read_at", null).eq("status", "posted");
    const { pushToMember } = await import("./push.functions");
    await pushToMember(other, { title: me?.username ?? "New message", body: data.audioPath ? "Sent you a voice note" : data.imagePath && !data.body ? "Sent you a photo" : data.body.slice(0, 120), url: `/messages/${chat.id}`, badge: unreadCount ?? undefined });
    return { status: "posted" as const };
  });

/** Receiver taps Report scam: end chat, block sender, send to moderators. */
export const reportScam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ chatId: z.string().uuid(), messageId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: msg } = await supabase.from("chat_messages").select("id, sender_id, chat_id").eq("id", data.messageId).eq("chat_id", data.chatId).maybeSingle();
    if (!msg || msg.sender_id === userId) throw new Error("Can't report this message.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("chats").update({ ended_at: new Date().toISOString() }).eq("id", data.chatId);
    await supabase.from("blocks").upsert({ blocker_id: userId, blocked_id: msg.sender_id }, { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true });
    await supabase.from("reports").insert({ reporter_id: userId, reported_id: msg.sender_id, reason: "Scam: asked to move off-site", location: `chat:${data.chatId}`, message_ids: [msg.id] });
    await supabaseAdmin.from("flags").insert({ member_id: msg.sender_id, type: "scam", risk: "high", details: { chat_id: data.chatId, chat_message_id: msg.id, reported_by_receiver: true } });
    return { ok: true };
  });

/** "Delete for me": hides a message only for the caller. The message stays for the other person and for reports. */
export const hideDMForMe = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ messageId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: msg } = await supabase.from("chat_messages").select("id").eq("id", data.messageId).maybeSingle();
    if (!msg) throw new Error("Message not found.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("dm_hidden_messages").upsert({ member_id: userId, message_id: msg.id }, { onConflict: "member_id,message_id", ignoreDuplicates: true });
    if (error) throw new Error("Couldn't delete. Try again.");
    return { ok: true };
  });

/** Clears a whole chat from the caller's view only. New messages after this still show up. */
export const clearChatForMe = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ chatId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: chat } = await supabase.from("chats").select("id").eq("id", data.chatId).maybeSingle();
    if (!chat) throw new Error("Chat not found.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("dm_cleared_chats").upsert({ member_id: userId, chat_id: chat.id, cleared_at: new Date().toISOString() }, { onConflict: "member_id,chat_id" });
    if (error) throw new Error("Couldn't clear. Try again.");
    return { ok: true };
  });
