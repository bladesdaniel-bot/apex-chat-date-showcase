import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { scanNote } from "./scam-shield";
import { milesBetween, roundMiles } from "./distance";
import { memberLocation } from "./location-privacy";

export type DirectoryMember = {
  id: string; username: string; first_name: string | null; photo_path: string | null; selfie_path: string | null; selfie_taken_at: string | null; bio: string | null;
  looking_for: string | null; body_type: string | null; gender: string | null; looking_to_meet: string | null;
  city: string | null; state: string | null; age_group: string | null;
  here_for: "dating" | "friends" | "just_chatting"; verified: boolean; last_active: string;
  miles: number | null;
  age: number | null;
};

export function ageFrom(birth: string | null, now = new Date()): number | null {
  if (!birth) return null;
  const b = new Date(birth + "T00:00:00Z");
  let a = now.getUTCFullYear() - b.getUTCFullYear();
  const m = now.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < b.getUTCDate())) a--;
  return a >= 18 ? a : null;
}

/** Verified, visible, unblocked members. City is masked when the member chose "State only". */
export const listMembers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await supabase.from("members").update({ last_active: new Date().toISOString() }).eq("id", userId);
    const { data, error } = await supabase
      .from("members")
      .select("id, username, first_name, photo_path, selfie_path, selfie_taken_at, bio, looking_for, body_type, gender, looking_to_meet, city, state, show_city_or_state, location_hidden, age_group, here_for, verified, last_active, hidden_from_browse, status")
      .eq("status", "active").eq("verified", true).eq("hidden_from_browse", false).neq("id", userId)
      .order("last_active", { ascending: false }).limit(300);
    if (error) throw new Error("Couldn't load members. Try again.");
    type Row = { id: string; username: string; first_name: string | null; photo_path: string | null; selfie_path: string | null; selfie_taken_at: string | null; bio: string | null; looking_for: string | null; body_type: string | null; gender: string | null; looking_to_meet: string | null; city: string | null; state: string | null; show_city_or_state: string; location_hidden: boolean; age_group: string | null; here_for: DirectoryMember["here_for"]; verified: boolean; last_active: string };
    const rows = (data ?? []) as unknown as Row[];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: geo } = await supabaseAdmin.from("member_private").select("member_id, gps_lat, gps_lon, birth_date")
      .in("member_id", [userId, ...rows.map((m) => m.id)]);
    const births = new Map((geo ?? []).map((g) => [g.member_id, g.birth_date] as const));
    const pos = new Map((geo ?? []).filter((g) => g.gps_lat != null && g.gps_lon != null).map((g) => [g.member_id, g] as const));
    const me = pos.get(userId);
    return rows.map((m): DirectoryMember => {
      const other = pos.get(m.id);
      const miles = !m.location_hidden && me?.gps_lat != null && me.gps_lon != null && other?.gps_lat != null && other.gps_lon != null
        ? roundMiles(milesBetween(me.gps_lat, me.gps_lon, other.gps_lat, other.gps_lon)) : null;
      return {
      id: m.id, username: m.username, first_name: m.first_name, photo_path: m.photo_path, selfie_path: m.selfie_path, selfie_taken_at: m.selfie_taken_at, bio: m.bio, looking_for: m.looking_for, body_type: m.body_type, gender: m.gender, looking_to_meet: m.looking_to_meet,
      ...memberLocation(m, miles), age_group: m.age_group,
      here_for: m.here_for, verified: m.verified, last_active: m.last_active,
      age: ageFrom(births.get(m.id) ?? null),
      };
    });
  });

const DAILY_LIMIT_NEW = 10;

export const sendChatRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ toId: z.string().uuid(), note: z.string().trim().max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.toId === userId) return { ok: false as const, message: "That's you." };
    const { data: me } = await supabase.from("members").select("created_at, verified, status").eq("id", userId).single();
    const { data: canUse } = await supabase.rpc("is_verified_member", { _user_id: userId });
    if (!me || !canUse) return { ok: false as const, message: "Finish your ID check to send requests." };
    const { data: blocked } = await supabase.rpc("is_blocked_between", { _a: userId, _b: data.toId });
    if (blocked) return { ok: false as const, message: "You can't send a request to this member." };
    if (data.note) {
      const s = scanNote(data.note);
      if (!s.ok) return { ok: false as const, message: s.note };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: targetOk } = await supabaseAdmin.rpc("is_verified_member", { _user_id: data.toId });
    if (!targetOk) return { ok: false as const, message: "This member isn't available." };
    const { count: pending } = await supabaseAdmin.from("chat_requests").select("id", { count: "exact", head: true })
      .eq("status", "pending").or(`and(from_id.eq.${userId},to_id.eq.${data.toId}),and(from_id.eq.${data.toId},to_id.eq.${userId})`);
    if (pending) return { ok: false as const, message: "There's already a request waiting between you two." };
    if (Date.now() - new Date(me.created_at).getTime() < 3 * 86400000) {
      const { count } = await supabaseAdmin.from("chat_requests").select("id", { count: "exact", head: true })
        .eq("from_id", userId).gte("created_at", new Date(Date.now() - 86400000).toISOString());
      if ((count ?? 0) >= DAILY_LIMIT_NEW)
        return { ok: false as const, message: "New accounts can send 10 requests a day. Try again tomorrow." };
    }
    const { error } = await supabaseAdmin.from("chat_requests").insert({ from_id: userId, to_id: data.toId, note: data.note || null });
    if (error) return { ok: false as const, message: "Request didn't send. Try again." };
    return { ok: true as const };
  });

/** Opens (or reuses) a 1-on-1 text thread with another verified member. Like regular texting: no accept step. */
export const openDirectChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ toId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.toId === userId) return { ok: false as const, message: "That's you." };
    const { data: me } = await supabase.from("members").select("verified, status").eq("id", userId).single();
    const { data: canUse } = await supabase.rpc("is_verified_member", { _user_id: userId });
    if (!me || !canUse) return { ok: false as const, message: "Finish your ID check to send messages." };
    const { data: blocked } = await supabase.rpc("is_blocked_between", { _a: userId, _b: data.toId });
    if (blocked) return { ok: false as const, message: "You can't message this member." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: targetOk } = await supabaseAdmin.rpc("is_verified_member", { _user_id: data.toId });
    if (!targetOk) return { ok: false as const, message: "This member isn't available." };
    const { data: existing } = await supabaseAdmin.from("chats").select("id")
      .is("ended_at", null)
      .or(`and(member_a.eq.${userId},member_b.eq.${data.toId}),and(member_a.eq.${data.toId},member_b.eq.${userId})`)
      .order("started_at", { ascending: false }).limit(1).maybeSingle();
    if (existing) return { ok: true as const, chatId: existing.id };
    const { data: created, error } = await supabaseAdmin.from("chats").insert({ member_a: userId, member_b: data.toId }).select("id").single();
    if (error || !created) {
      // A simultaneous tap may have created it first; reuse that one.
      const { data: again } = await supabaseAdmin.from("chats").select("id").is("ended_at", null)
        .or(`and(member_a.eq.${userId},member_b.eq.${data.toId}),and(member_a.eq.${data.toId},member_b.eq.${userId})`)
        .limit(1).maybeSingle();
      if (again) return { ok: true as const, chatId: again.id };
      return { ok: false as const, message: "Couldn't open the chat. Try again." };
    }
    // Any waiting old-style request between the two is now moot.
    await supabaseAdmin.from("chat_requests").update({ status: "accepted", responded_at: new Date().toISOString() })
      .eq("status", "pending").or(`and(from_id.eq.${userId},to_id.eq.${data.toId}),and(from_id.eq.${data.toId},to_id.eq.${userId})`);
    return { ok: true as const, chatId: created.id };
  });
