import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ageFrom } from "./members.functions";
import { memberLocation } from "./location-privacy";

export type ProfileViewer = {
  id: string; username: string; photo_path: string | null; verified: boolean;
  city: string | null; state: string | null; age: number | null; viewed_at: string;
};

/** Records one view per viewer per member per day. Hidden members browse without leaving a trace. */
export const recordProfileView = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ viewedId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.viewedId === userId) return { ok: true };
    const { data: me } = await supabase.from("members").select("verified, status, hidden_from_browse").eq("id", userId).single();
    const { data: canUse } = await supabase.rpc("is_verified_member", { _user_id: userId });
    if (!me || !canUse || me.hidden_from_browse) return { ok: true };
    const { data: blocked } = await supabase.rpc("is_blocked_between", { _a: userId, _b: data.viewedId });
    if (blocked) return { ok: true };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("profile_views").upsert(
      { viewer_id: userId, viewed_id: data.viewedId, viewed_at: new Date().toISOString() },
      { onConflict: "viewer_id,viewed_id,day" },
    );
    return { ok: true };
  });

/** Who viewed my profile in the last 30 days (latest view per person). */
export const listProfileViewers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const { data: views } = await supabaseAdmin.from("profile_views").select("viewer_id, viewed_at")
      .eq("viewed_id", userId).gte("viewed_at", since).order("viewed_at", { ascending: false }).limit(500);
    const latest = new Map<string, string>();
    for (const v of views ?? []) if (!latest.has(v.viewer_id)) latest.set(v.viewer_id, v.viewed_at);
    const ids = [...latest.keys()];
    if (!ids.length) return [] as ProfileViewer[];
    const [{ data: ms }, { data: priv }, { data: blocks }] = await Promise.all([
      supabaseAdmin.from("members").select("id, username, photo_path, verified, city, state, show_city_or_state, location_hidden, status, hidden_from_browse").in("id", ids),
      supabaseAdmin.from("member_private").select("member_id, birth_date").in("member_id", ids),
      supabaseAdmin.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`),
    ]);
    const blocked = new Set((blocks ?? []).map((b) => (b.blocker_id === userId ? b.blocked_id : b.blocker_id)));
    const births = new Map((priv ?? []).map((p) => [p.member_id, p.birth_date] as const));
    return (ms ?? [])
      .filter((m) => m.status === "active" && !m.hidden_from_browse && !blocked.has(m.id))
      .map((m): ProfileViewer => ({
        id: m.id, username: m.username, photo_path: m.photo_path, verified: m.verified,
        ...memberLocation(m),
        age: ageFrom(births.get(m.id) ?? null), viewed_at: latest.get(m.id) ?? "",
      }))
      .sort((a, b) => b.viewed_at.localeCompare(a.viewed_at));
  });
