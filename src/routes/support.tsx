import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { SUPPORT_TOPICS, replyTime, type SupportTopic } from "@/lib/support";
import { cn } from "@/lib/utils";
import { useServerFn } from "@tanstack/react-start";
import { sendGuestTicket } from "@/lib/guest-support.functions";

export const Route = createFileRoute("/support")({
  validateSearch: (s: Record<string, unknown>): { topic?: string | undefined } => ({ topic: typeof s["topic"] === "string" ? s["topic"] : undefined }),
  head: () => ({
    meta: [
      { title: "Help & Support | Apex Chat Date" },
      { name: "description", content: "Send a message to the Apex Chat Date team. We reply in the app and by email." },
      { property: "og:title", content: "Help & Support | Apex Chat Date" },
      { property: "og:description", content: "Send a message to the Apex Chat Date team. We reply in the app and by email." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SupportPage,
});

const STATUS: Record<string, { label: string; cls: string }> = {
  open: { label: "Open", cls: "bg-primary/15 text-primary" },
  waiting_on_member: { label: "Waiting on you", cls: "bg-friends-soft text-friends" },
  solved: { label: "Solved", cls: "bg-success/15 text-success" },
};

function SupportPage() {
  const router = useRouter();
  const { ready, user } = useAuth();
  const qc = useQueryClient();
  const { topic: initial } = Route.useSearch();
  const [topic, setTopic] = useState<SupportTopic>((SUPPORT_TOPICS as readonly string[]).includes(initial ?? "") ? (initial as SupportTopic) : "Billing");
  const [email, setEmail] = useState("");
  const [uname, setUname] = useState("");
  const [guestSent, setGuestSent] = useState(false);
  const guestSend = useServerFn(sendGuestTicket);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState<{ n: number; topic: SupportTopic } | null>(null);

  const tickets = useQuery({
    queryKey: ["my-tickets", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: t } = await supabase.from("support_tickets").select("id, ticket_number, topic, message, status, created_at").order("created_at", { ascending: false });
      const ids = (t ?? []).map((x) => x.id);
      const { data: r } = ids.length
        ? await supabase.from("support_replies").select("ticket_id, message, from_staff, created_at").in("ticket_id", ids).order("created_at")
        : { data: [] };
      return (t ?? []).map((x) => ({ ...x, replies: (r ?? []).filter((y) => y.ticket_id === x.id) }));
    },
  });

  async function send() {
    const body = message.trim();
    if (body.length < 5) { setErr("Tell us a bit more so we can help."); return; }
    if (!user) {
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setErr("Enter an email so we can reply."); return; }
      setBusy(true); setErr(null);
      try {
        const r = await guestSend({ data: { email: email.trim(), username: uname.trim() || undefined, topic, message: body } });
        if (!r.ok) setErr(r.error); else { setGuestSent(true); setMessage(""); }
      } catch { setErr("Message didn't send. Try again."); }
      setBusy(false);
      return;
    }
    setBusy(true); setErr(null);
    const { data, error } = await supabase.from("support_tickets").insert({ member_id: user.id, topic, message: body.slice(0, 4000) }).select("ticket_number").single();
    setBusy(false);
    if (error || !data) { setErr("Message didn't send. Try again."); return; }
    setSent({ n: data.ticket_number, topic });
    setMessage("");
    qc.invalidateQueries({ queryKey: ["my-tickets"] });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
      <div className="flex items-center gap-3">
        <button onClick={() => router.history.back()} aria-label="Back" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-card"><ChevronLeft className="h-5 w-5" /></button>
        <h1 className="font-display text-3xl font-bold">Help & Support</h1>
      </div>
      <p className="text-lg text-secondary-foreground">Send a message to the Apex Chat Date team. We'll reply here and by email.</p>

      <p className="rounded-2xl border border-border bg-card p-4 text-secondary-foreground">Every concern is dealt with within 24 hours.</p>

      {guestSent ? (
        <div className="rounded-2xl border border-success/40 bg-card p-5">
          <p className="font-display text-xl font-bold">Sent. Thanks.</p>
          <p className="mt-1 text-secondary-foreground">We'll reply to {email} within 24 hours.</p>
        </div>
      ) : sent ? (
        <div className="rounded-2xl border border-success/40 bg-card p-5">
          <p className="font-display text-xl font-bold">Sent. Ticket #{sent.n}</p>
          <p className="mt-1 text-secondary-foreground">We usually reply within {replyTime(sent.topic)}.</p>
          <button onClick={() => setSent(null)} className="mt-4 min-h-11 rounded-2xl border border-border-strong px-4">Send another message</button>
        </div>
      ) : (
        <>
          <fieldset>
            <legend className="mb-3 text-lg font-semibold">What's it about?</legend>
            <div className="flex flex-wrap gap-2">
              {SUPPORT_TOPICS.map((t) => (
                <button key={t} type="button" onClick={() => setTopic(t)} aria-pressed={topic === t}
                  className={cn("min-h-12 rounded-full border px-5 font-medium",
                    topic === t ? "border-primary bg-primary/15 text-primary" : "border-border-strong bg-surface-2 hover:bg-card")}>
                  {t}
                </button>
              ))}
            </div>
          </fieldset>
          {topic === "Safety" && (
            <p role="note" className="rounded-2xl border border-destructive/50 bg-card p-4 text-secondary-foreground">
              Safety messages go to the front of the line. If you're in danger right now, call 911.
            </p>
          )}
          <label className="block">
            <span className="mb-2 block text-lg font-semibold">Your message</span>
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={6} maxLength={4000} placeholder="Tell us what happened..."
              className="w-full rounded-2xl border border-border-strong bg-card p-4 text-base placeholder:text-muted-foreground focus:border-primary focus:outline-none" />
          </label>
          {ready && !user ? (
            <>
              <label className="block">
                <span className="mb-2 block text-lg font-semibold">Your email</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} autoComplete="email"
                  className="min-h-12 w-full rounded-2xl border border-border-strong bg-card px-4 text-base focus:border-primary focus:outline-none" />
              </label>
              <label className="block">
                <span className="mb-2 block text-lg font-semibold">Username (if you have one)</span>
                <input value={uname} onChange={(e) => setUname(e.target.value)} maxLength={40}
                  className="min-h-12 w-full rounded-2xl border border-border-strong bg-card px-4 text-base focus:border-primary focus:outline-none" />
              </label>
              <p className="text-sm text-muted-foreground">Have an account? <Link to="/join" className="text-primary underline">Log in</Link> to track replies here.</p>
            </>
          ) : (
            <p className="flex items-center gap-2 text-secondary-foreground"><Check className="h-5 w-5 text-success" /> Your account info is attached automatically</p>
          )}
          {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
          <button onClick={send} disabled={busy} className="min-h-14 w-full rounded-2xl bg-primary text-lg font-semibold text-primary-foreground disabled:opacity-50">
            {busy ? "Sending…" : "Send to Apex Chat Date support"}
          </button>
        </>
      )}

      {user && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Your messages</h2>
          {tickets.data?.length === 0 && <p className="text-muted-foreground">No messages yet.</p>}
          <ul className="space-y-3">
            {tickets.data?.map((t) => {
              const s = STATUS[t.status] ?? STATUS["open"]!;
              const last = t.replies.at(-1);
              return (
                <li key={t.id} className="rounded-2xl border border-border-strong bg-card p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">#{t.ticket_number} · {t.topic}</p>
                    <span className={cn("rounded-full px-3 py-1 text-sm font-medium", s.cls)}>{s.label}</span>
                  </div>
                  <p className="mt-2 text-muted-foreground">{last ? `${last.from_staff ? "Apex Chat Date" : "You"}: ${last.message}` : t.message}</p>
                  {t.replies.length > 1 && (
                    <details className="mt-2">
                      <summary className="min-h-11 cursor-pointer py-2 text-sm text-primary">Show all {t.replies.length} replies</summary>
                      <ul className="space-y-2 text-sm">
                        {t.replies.map((r, i) => <li key={i} className="text-secondary-foreground"><b>{r.from_staff ? "Apex Chat Date" : "You"}:</b> {r.message}</li>)}
                      </ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
