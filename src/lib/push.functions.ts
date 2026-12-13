import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Saves this device so the member gets message alerts on it. */
export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i) => z.object({ endpoint: z.string().url().max(1000), p256dh: z.string().min(1).max(300), auth: z.string().min(1).max(100) }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert({ endpoint: data.endpoint, member_id: context.userId, p256dh: data.p256dh, auth: data.auth }, { onConflict: "endpoint" });
    if (error) throw new Error("Couldn't turn on alerts.");
    return { ok: true };
  });

/** Server-only: send an alert to every device of a member. Never throws. */
export async function pushToMember(memberId: string, payload: { title: string; body: string; url: string; badge?: number | undefined }) {
  try {
    const jwk = process.env["VAPID_PRIVATE_JWK"];
    if (!jwk) return;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: subs } = await supabaseAdmin.from("push_subscriptions").select("endpoint, p256dh, auth").eq("member_id", memberId);
    if (!subs?.length) return;
    const { buildPushHTTPRequest } = await import("@pushforge/builder");
    await Promise.all(subs.map(async (s) => {
      try {
        const req = await buildPushHTTPRequest({
          privateJWK: jwk,
          subscription: { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          message: { payload: { title: payload.title, body: payload.body, url: payload.url, badge: payload.badge ?? null }, adminContact: "mailto:support@apexchatdate.com", options: { ttl: 86400, urgency: "high" } },
        });
        const res = await fetch(req.endpoint, { method: "POST", headers: req.headers, body: req.body });
        if (res.status === 404 || res.status === 410) await supabaseAdmin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      } catch { /* skip this device */ }
    }));
  } catch { /* alerts are best-effort */ }
}
