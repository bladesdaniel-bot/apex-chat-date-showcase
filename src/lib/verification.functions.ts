import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const BUCKET = "verification-docs";

export const submitVerification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        idPath: z.string().min(1).max(300),
        selfiePath: z.string().min(1).max(300),
        consent: z.literal(true),
        rulesAccepted: z.literal(true),
        birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const prefix = `${userId}/`;
    if (!data.idPath.startsWith(prefix) || !data.selfiePath.startsWith(prefix)) {
      throw new Error("Those files don't belong to your account.");
    }

    const birth = new Date(data.birthDate + "T00:00:00Z");
    if (Number.isNaN(birth.getTime())) throw new Error("Please enter a real birth date.");
    const now = new Date();
    let age = now.getUTCFullYear() - birth.getUTCFullYear();
    const m = now.getUTCMonth() - birth.getUTCMonth();
    if (m < 0 || (m === 0 && now.getUTCDate() < birth.getUTCDate())) age--;
    if (age < 18) throw new Error("You must be 18 or older to join Apex Chat Date.");
    if (age > 120) throw new Error("Please enter a real birth date.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: authUser, error: userErr } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (userErr || !authUser.user) throw new Error("We couldn't find your account.");
    if (!authUser.user.email_confirmed_at) throw new Error("Please confirm your email first.");

    const { data: priv } = await supabaseAdmin.from("member_private").select("phone").eq("member_id", userId).maybeSingle();
    if (!priv?.phone) throw new Error("Please add your phone number first.");

    // Both files must really exist in the member's own folder
    const { data: files } = await supabaseAdmin.storage.from(BUCKET).list(userId, { limit: 100 });
    const names = new Set((files ?? []).map((f) => `${userId}/${f.name}`));
    if (!names.has(data.idPath) || !names.has(data.selfiePath)) {
      throw new Error("Your ID or selfie didn't upload. Please try again.");
    }

    const { data: existing } = await supabaseAdmin
      .from("verifications")
      .select("id")
      .eq("member_id", userId)
      .eq("status", "pending")
      .maybeSingle();
    if (existing) return { ok: true as const };

    const { data: member } = await supabaseAdmin
      .from("members")
      .select("verified")
      .eq("id", userId)
      .maybeSingle();

    const { error } = await supabaseAdmin.from("verifications").insert({
      member_id: userId,
      id_photo_path: data.idPath,
      selfie_path: data.selfiePath,
      status: "pending",
      type: member?.verified ? "re_verify" : "sign_up",
    });
    if (error) throw new Error("Something went wrong saving your verification.");

    // Self-reported birth date unlocks age-group rooms now; staff confirm it against the ID on approval.
    if (!member?.verified) {
      await supabaseAdmin.from("member_private").update({ birth_date: data.birthDate, updated_at: new Date().toISOString() }).eq("member_id", userId);
      const { data: group } = await supabaseAdmin.rpc("age_group_for", { _birth: data.birthDate });
      if (group) await supabaseAdmin.from("members").update({ age_group: group }).eq("id", userId);
    }
    return { ok: true as const };
  });

export const savePhoneOnFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ phone: z.string().regex(/^\+\d{10,15}$/) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: banned } = await supabaseAdmin.from("banned_identities").select("id").eq("phone", data.phone).limit(1);
    if (banned && banned.length) throw new Error("This phone number can't be used. Contact support if this is a mistake.");
    const { error } = await supabaseAdmin
      .from("member_private")
      .update({ phone: data.phone, updated_at: new Date().toISOString() })
      .eq("member_id", context.userId);
    if (error) throw new Error("We couldn't save your phone number. Please try again.");
    return { ok: true as const, phone: data.phone };
  });

export const getPhoneOnFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("member_private").select("phone").eq("member_id", context.userId).maybeSingle();
    return { phone: (data?.phone as string | null) ?? null };
  });

export const getMyBirthDate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("member_private").select("birth_date").eq("member_id", context.userId).maybeSingle();
    return { birthDate: (data?.birth_date as string | null) ?? null };
  });
