import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeSignupIp, signupIpLocation } from "./signup-network.server";

/** Capture one next connection per identity, without replacing original signup evidence. */
export const captureNextSignin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const ip = normalizeSignupIp(getRequestHeader("cf-connecting-ip") ?? getRequestHeader("true-client-ip") ?? getRequestHeader("x-real-ip") ?? getRequestHeader("x-forwarded-for"));
    if (!ip) return { ok: false };
    // Auth middleware supplies the identity; no caller-provided ID or IP is accepted.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error: readError } = await supabaseAdmin.from("member_signin_network")
      .select("member_id").eq("member_id", context.userId).maybeSingle();
    if (readError) throw new Error("Couldn't check sign-in connection.");
    if (existing) return { ok: true };
    const location = await signupIpLocation(ip);
    const { error } = await supabaseAdmin.from("member_signin_network").upsert({
      member_id: context.userId, ip_address: ip, ...location,
    }, { onConflict: "member_id", ignoreDuplicates: true });
    if (error) throw new Error("Couldn't save sign-in connection.");
    return { ok: true };
  });