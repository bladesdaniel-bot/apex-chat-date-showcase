import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const setMaintenanceMode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: owner, error: roleError } = await context.supabase.rpc("has_staff_role", { _user_id: context.userId, _role: "owner" });
    if (roleError || owner !== true) throw new Error("Only the owner can change maintenance mode.");
    const { data: saved, error } = await context.supabase.from("maintenance_settings")
      .update({ enabled: data.enabled, updated_at: new Date().toISOString() }).eq("id", true).select("enabled").single();
    if (error || !saved) throw new Error("Couldn't change maintenance mode. Try again.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("audit_log").insert({ actor_id: context.userId, action: "maintenance_mode", details: { enabled: saved.enabled } });
    return { enabled: saved.enabled };
  });