import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SUPPORT_TOPICS } from "./support";

const schema = z.object({
  email: z.string().trim().email().max(255),
  username: z.string().trim().max(40).optional(),
  topic: z.enum(SUPPORT_TOPICS),
  message: z.string().trim().min(5).max(4000),
});

/** Public: lets people who aren't signed in (or are locked out) contact support. */
export const sendGuestTicket = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email.toLowerCase();
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const { count } = await supabaseAdmin.from("guest_support_tickets").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", since);
    if ((count ?? 0) >= 3) return { ok: false as const, error: "You've already sent a few messages today. We'll reply within 24 hours." };
    const { error } = await supabaseAdmin.from("guest_support_tickets").insert({ email, username: data.username || null, topic: data.topic, message: data.message });
    if (error) { console.error(error); return { ok: false as const, error: "Message didn't send. Try again." }; }
    return { ok: true as const };
  });

export const listGuestTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("guest_support_tickets").select("id, email, username, topic, message, status, created_at").order("created_at", { ascending: false }).limit(100);
    return data ?? [];
  });

export const solveGuestTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("guest_support_tickets").update({ status: "solved" }).eq("id", data.id);
    return { ok: true };
  });
