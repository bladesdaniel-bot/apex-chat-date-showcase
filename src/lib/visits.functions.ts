import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function todaysHash() {
  const ip = getRequestHeader("cf-connecting-ip") ?? getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ua = getRequestHeader("user-agent") ?? "";
  const day = new Date().toISOString().slice(0, 10);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${day}|${ip}|${ua}`));
  const hash = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return { day, hash };
}

/** Counts one signed-out visitor per day. Only a one-way hash is stored, never the IP. */
export const recordVisit = createServerFn({ method: "POST" }).handler(async () => {
  const { day, hash } = await todaysHash();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin.from("site_visits").upsert({ day, visitor_hash: hash }, { onConflict: "day,visitor_hash", ignoreDuplicates: true });
  return { ok: true };
});

/** Signed-in members remove today's visit mark from their own device (same hash only). */
export const removeMyVisit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { day, hash } = await todaysHash();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("site_visits").delete().eq("day", day).eq("visitor_hash", hash);
    return { ok: true };
  });
