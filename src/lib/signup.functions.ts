import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestUrl } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { isNewSignup, requireAdultSignup, signupRequestSchema } from "./signup-policy";
import { normalizeSignupIp, signupIpLocation } from "./signup-network.server";

/** Public signup: auth creates the identity before any privileged network write. */
export const signupWithNetwork = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => signupRequestSchema.parse(input))
  .handler(async ({ data }) => {
    requireAdultSignup(data.birthDate);
    // The hosting edge sets this header. Never accept an IP or target member ID from form data.
    const ip = normalizeSignupIp(getRequestHeader("cf-connecting-ip") ?? getRequestHeader("true-client-ip") ?? getRequestHeader("x-real-ip") ?? getRequestHeader("x-forwarded-for"));
    const recordedAt = new Date().toISOString();
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const auth = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
    });
    const { data: result, error } = await auth.auth.signUp({
      email: data.email, password: data.password,
      options: {
        emailRedirectTo: `${new URL(getRequestUrl()).origin}/verify`,
        data: { username: data.username, first_name: data.firstName, last_name: data.lastName, birth_date: data.birthDate, gender: data.gender || null, looking_to_meet: data.lookingToMeet || null, here_for: data.hereFor || null },
      },
    });
    if (error) return { ok: false as const, message: error.message };
    if (result.user && isNewSignup(result.user)) {
      // Only a genuine new identity returned by auth is allowed to receive a record.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: writeError } = await supabaseAdmin.from("member_signup_network").upsert({ member_id: result.user.id, ip_address: ip, recorded_at: recordedAt }, { onConflict: "member_id", ignoreDuplicates: true });
      if (writeError) console.error("Signup network record could not be saved.");
      else if (ip) {
        const location = await signupIpLocation(ip);
        const { error: locationError } = await supabaseAdmin.from("member_signup_network").update(location).eq("member_id", result.user.id).eq("recorded_at", recordedAt);
        if (locationError) console.error("Signup network location could not be saved.");
      }
    }
    // Network details and auth credentials never cross this response boundary.
    return { ok: true as const };
  });