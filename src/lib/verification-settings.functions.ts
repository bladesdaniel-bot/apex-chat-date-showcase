import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const setIdCheckRequired = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ required: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: owner, error: roleError } = await context.supabase.rpc("has_staff_role", { _user_id: context.userId, _role: "owner" });
    if (roleError || owner !== true) throw new Error("Only the owner can change this.");
    const { error } = await context.supabase.from("verification_settings")
      .update({ id_required: data.required, updated_at: new Date().toISOString() }).eq("id", true);
    if (error) throw new Error("Couldn't change the ID check setting.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("audit_log").insert({ actor_id: context.userId, action: "id_check_required", details: { required: data.required } });
    return { required: data.required };
  });
