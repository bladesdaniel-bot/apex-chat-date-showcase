import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireLocationPrivacyEnabled, requireLocationPrivacyOwner } from "./location-privacy";

export const getLocationPrivacy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: settings, error: settingsError }, { data: member, error: memberError }] = await Promise.all([
      context.supabase.from("location_privacy_settings").select("location_hiding_enabled").eq("id", true).single(),
      context.supabase.from("members").select("location_hidden").eq("id", context.userId).single(),
    ]);
    if (settingsError || memberError || !settings || !member) throw new Error("Couldn't load location privacy.");
    return { enabled: settings.location_hiding_enabled, hidden: member.location_hidden };
  });

export const setMyLocationPrivacy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ hidden: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: settings, error: settingsError } = await context.supabase.from("location_privacy_settings")
      .select("location_hiding_enabled").eq("id", true).single();
    if (settingsError || !settings) throw new Error("Couldn't load location privacy.");
    requireLocationPrivacyEnabled(settings.location_hiding_enabled);
    // The database trigger masks public fields and checks availability again atomically.
    const { error } = await context.supabase.from("members").update({ location_hidden: data.hidden }).eq("id", context.userId);
    if (error) throw new Error("Couldn't change location privacy. Your existing choice is unchanged.");
    return { hidden: data.hidden };
  });

export const setLocationPrivacyAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: owner, error: roleError } = await context.supabase.rpc("has_staff_role", { _user_id: context.userId, _role: "owner" });
    requireLocationPrivacyOwner(!roleError && owner === true);
    const { error } = await context.supabase.from("location_privacy_settings")
      .update({ location_hiding_enabled: data.enabled }).eq("id", true);
    if (error) throw new Error("Couldn't change location privacy availability.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("audit_log").insert({ actor_id: context.userId, action: "location_privacy_availability", details: { enabled: data.enabled } });
    return { enabled: data.enabled };
  });