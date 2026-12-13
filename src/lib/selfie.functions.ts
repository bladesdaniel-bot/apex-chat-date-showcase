import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const BUCKET = "member-photos";

/**
 * Saves a member's verified selfie.
 * The browser uploads the camera photo to <member id>/selfie-upload-*.jpg (after the face check),
 * then this moves it to verified/<member id>/selfie-*.jpg, where members can view it but never
 * change or delete it. The database stamps the date and blocks removing it.
 * If the member has no main photo yet (or their main photo was the old selfie), the selfie becomes it.
 */
export const saveVerifiedSelfie = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ uploadPath: z.string().min(1).max(300) }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    if (!data.uploadPath.startsWith(`${userId}/selfie-upload-`) || data.uploadPath.includes("..")) {
      throw new Error("That photo doesn't belong to your account.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const store = supabaseAdmin.storage.from(BUCKET);

    const { data: file, error: dlErr } = await store.download(data.uploadPath);
    if (dlErr || !file) throw new Error("Your selfie didn't upload. Please try again.");
    if (file.size > 5 * 1024 * 1024) throw new Error("That photo is too large.");

    const verifiedPath = `verified/${userId}/selfie-${Date.now()}.jpg`;
    const { error: upErr } = await store.upload(verifiedPath, file, { contentType: "image/jpeg" });
    if (upErr) throw new Error("Couldn't save your selfie. Please try again.");
    await store.remove([data.uploadPath]);

    const { data: member } = await supabaseAdmin.from("members").select("photo_path, selfie_path").eq("id", userId).maybeSingle();
    const oldSelfie = member?.selfie_path ?? null;
    const useAsMain = !member?.photo_path || member.photo_path === oldSelfie;

    const { error: saveErr } = await supabaseAdmin
      .from("members")
      .update(useAsMain ? { selfie_path: verifiedPath, photo_path: verifiedPath } : { selfie_path: verifiedPath })
      .eq("id", userId);
    if (saveErr) {
      await store.remove([verifiedPath]);
      throw new Error("Couldn't save your selfie. Please try again.");
    }
    if (oldSelfie && oldSelfie !== verifiedPath) await store.remove([oldSelfie]);
    return { selfiePath: verifiedPath };
  });
