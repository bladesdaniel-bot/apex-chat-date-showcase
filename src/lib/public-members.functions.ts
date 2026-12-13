import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ageFrom } from "./members.functions";
import { memberLocation } from "./location-privacy";

export type PublicMember = {
  id: string; username: string; first_name: string | null; photo_url: string | null; bio: string | null;
  looking_for: string | null; body_type: string | null; gender: string | null; looking_to_meet: string | null;
  city: string | null; state: string | null; here_for: "dating" | "friends" | "just_chatting";
  last_active: string; age: number | null;
};

const COLS = "id, username, first_name, photo_path, bio, looking_for, body_type, gender, looking_to_meet, city, state, show_city_or_state, location_hidden, here_for, last_active";

/**
 * Public, view-only member showcase for visitors. Only public profile fields are
 * projected; never email, phone, last name, ID, exact GPS or distance.
 */
export const listPublicMembers = createServerFn({ method: "GET" }).handler(async (): Promise<PublicMember[]> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("members").select(COLS)
    .eq("status", "active").eq("verified", true).eq("hidden_from_browse", false)
    .order("last_active", { ascending: false }).limit(60);
  if (error) throw new Error("Couldn't load members.");
  type Row = { id: string; username: string; first_name: string | null; photo_path: string | null; bio: string | null; looking_for: string | null; body_type: string | null; gender: string | null; looking_to_meet: string | null; city: string | null; state: string | null; show_city_or_state: string; location_hidden: boolean; here_for: PublicMember["here_for"]; last_active: string };
  const rows = (data ?? []) as unknown as Row[];
  const { data: priv } = await supabaseAdmin.from("member_private").select("member_id, birth_date").in("member_id", rows.map((r) => r.id));
  const births = new Map((priv ?? []).map((p) => [p.member_id, p.birth_date] as const));
  const paths = rows.map((r) => r.photo_path).filter((p): p is string => !!p);
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: s } = await supabaseAdmin.storage.from("member-photos").createSignedUrls(paths, 3600);
    for (const x of s ?? []) if (x.path && x.signedUrl) urls.set(x.path, x.signedUrl);
  }
  return rows.map((r) => ({
    id: r.id, username: r.username, first_name: r.first_name, photo_url: r.photo_path ? urls.get(r.photo_path) ?? null : null,
    bio: r.bio, looking_for: r.looking_for, body_type: r.body_type, gender: r.gender, looking_to_meet: r.looking_to_meet,
    ...memberLocation(r), here_for: r.here_for, last_active: r.last_active,
    age: ageFrom(births.get(r.id) ?? null),
  }));
});

/** Gallery photos of one publicly listed member (view-only). */
export const getPublicGallery = createServerFn({ method: "GET" })
  .inputValidator((i) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data }): Promise<string[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: m } = await supabaseAdmin.from("members").select("id").eq("id", data.id)
      .eq("status", "active").eq("verified", true).eq("hidden_from_browse", false).maybeSingle();
    if (!m) return [];
    const { data: rows } = await supabaseAdmin.from("member_photos").select("path").eq("member_id", data.id).order("created_at").limit(15);
    const paths = (rows ?? []).map((r) => r.path);
    if (!paths.length) return [];
    const { data: s } = await supabaseAdmin.storage.from("member-photos").createSignedUrls(paths, 3600);
    return (s ?? []).map((x) => x.signedUrl).filter((u): u is string => !!u);
  });
