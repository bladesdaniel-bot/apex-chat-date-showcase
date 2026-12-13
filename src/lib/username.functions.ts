import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Public: tells sign-up whether a username is free, plus a few free alternatives.
export const checkUsername = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ username: z.string().trim().regex(/^[a-zA-Z0-9_]{3,20}$/) }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const base = data.username.toLowerCase();
    const stem = base.slice(0, 16);
    const candidates = [base, `${stem}_`, `${stem}${new Date().getFullYear() % 100}`, `the${base}`.slice(0, 20),
      ...Array.from({ length: 6 }, () => `${stem}${Math.floor(Math.random() * 900 + 100)}`)];
    const { data: taken } = await supabaseAdmin.from("members").select("username").in("username", candidates);
    const used = new Set((taken ?? []).map((r) => r.username.toLowerCase()));
    const available = !used.has(base);
    const suggestions = available ? [] : [...new Set(candidates.slice(1))].filter((c) => !used.has(c)).slice(0, 3);
    return { available, suggestions };
  });
