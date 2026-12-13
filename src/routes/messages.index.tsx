import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { Rose } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { MemberAvatar } from "@/components/lobby/Avatar";
import { VerifiedBadge } from "@/components/lobby/VerifiedBadge";

export const Route = createFileRoute("/messages/")({
  head: () => ({
    meta: [
      { title: "Messages | Apex Chat Date" },
      { name: "description", content: "Your private chats, roses and unread messages." },
      { property: "og:title", content: "Messages | Apex Chat Date" },
      { property: "og:description", content: "Your private chats, roses and unread messages." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Inbox,
});

type Card = { id: string; username: string; photo_path: string | null; verified: boolean; city: string | null; state: string | null };

async function loadInbox(uid: string) {
  const [{ data: reqs }, { data: chats }, { data: hearts }] = await Promise.all([
    supabase.from("chat_requests").select("id, from_id, to_id, note, status, created_at").eq("status", "pending").order("created_at", { ascending: false }),
    supabase.from("chats").select("id, member_a, member_b, started_at, ended_at").order("started_at", { ascending: false }),
    supabase.from("hearts").select("from_id, note, created_at").eq("to_id", uid).order("created_at", { ascending: false }).limit(100),
  ]);
  const chatIds = (chats ?? []).map((c) => c.id);
  const [{ data: cleared }, { data: recent }] = chatIds.length ? await Promise.all([
    supabase.from("dm_cleared_chats").select("chat_id, cleared_at"),
    supabase.from("chat_messages").select("chat_id, created_at, sender_id, body, audio_path, image_path, read_at, status").in("chat_id", chatIds).order("created_at", { ascending: false }).limit(1000),
  ]) : [{ data: [] }, { data: [] }];
  const lastAt = new Map<string, string>();
  const lastMsg = new Map<string, { body: string; audio: boolean; mine: boolean; at: string }>();
  const unread = new Map<string, number>();
  recent?.forEach((m) => {
    if (!lastAt.has(m.chat_id)) {
      lastAt.set(m.chat_id, m.created_at);
      lastMsg.set(m.chat_id, { body: m.body || (m.image_path ? "Photo" : ""), audio: !!m.audio_path, mine: m.sender_id === uid, at: m.created_at });
    }
    if (m.sender_id !== uid && !m.read_at && m.status === "posted") unread.set(m.chat_id, (unread.get(m.chat_id) ?? 0) + 1);
  });
  const clearedAt = new Map((cleared ?? []).map((c) => [c.chat_id, c.cleared_at]));
  const visibleChats = (chats ?? []).filter((c) => { const cl = clearedAt.get(c.id); if (!cl) return true; const l = lastAt.get(c.id); return !!l && l > cl; });
  const ids = new Set<string>();
  reqs?.forEach((r) => ids.add(r.from_id === uid ? r.to_id : r.from_id));
  hearts?.forEach((h) => ids.add(h.from_id));
  visibleChats.forEach((c) => ids.add(c.member_a === uid ? c.member_b : c.member_a));
  const { data: cards } = ids.size ? await supabase.rpc("member_cards", { _ids: [...ids] }) : { data: [] as Card[] };
  const byId = new Map((cards ?? []).map((c) => [c.id, c as Card]));
  return {
    hearts: (hearts ?? []).filter((h) => byId.has(h.from_id)).map((h) => ({ ...h, who: byId.get(h.from_id)! })),
    incoming: (reqs ?? []).filter((r) => r.to_id === uid && byId.has(r.from_id)).map((r) => ({ ...r, who: byId.get(r.from_id)! })),
    outgoing: (reqs ?? []).filter((r) => r.from_id === uid && byId.has(r.to_id)).map((r) => ({ ...r, who: byId.get(r.to_id)! })),
    chats: (visibleChats.map((c) => ({ ...c, who: byId.get(c.member_a === uid ? c.member_b : c.member_a), last: lastMsg.get(c.id) ?? null, unread: unread.get(c.id) ?? 0 })).filter((c) => c.who) as
      { id: string; ended_at: string | null; started_at: string; who: Card; last: { body: string; audio: boolean; mine: boolean; at: string } | null; unread: number }[])
      .sort((a, b) => (b.last?.at ?? b.started_at).localeCompare(a.last?.at ?? a.started_at)),
  };
}

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

const place = (c: Card) => [c.city, c.state].filter(Boolean).join(", ");

function Inbox() {
  const { ready, user, member , pendingReview } = useAuth();
  const canUse = !!member?.verified || pendingReview;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ["inbox", user?.id], queryFn: () => loadInbox(user!.id), enabled: !!user && canUse });

  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel(`inbox-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_requests" }, () => qc.invalidateQueries({ queryKey: ["inbox"] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages" }, () => qc.invalidateQueries({ queryKey: ["inbox"] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "hearts" }, () => qc.invalidateQueries({ queryKey: ["inbox"] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);

  async function answer(id: string, status: "accepted" | "declined") {
    const { error } = await supabase.from("chat_requests").update({ status }).eq("id", id);
    if (error) { toast.error("Couldn't update that request. Try again."); return; }
    if (status === "accepted") {
      const { data } = await supabase.from("chats").select("id").eq("request_id", id).maybeSingle();
      if (data) { navigate({ to: "/messages/$chatId", params: { chatId: data.id } }); return; }
    }
    qc.invalidateQueries({ queryKey: ["inbox"] });
  }

  if (ready && !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Messages</h1>
        <p className="mt-2 text-secondary-foreground">Log in to see your chats.</p>
        <Link to="/join" className="mt-6 inline-flex min-h-12 items-center rounded-2xl bg-primary px-6 font-semibold text-primary-foreground">Log in</Link>
      </div>
    );
  }
  const d = q.data;
  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-6">
      <h1 className="font-display text-3xl font-bold">Messages</h1>
      {d && d.hearts.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold"><Rose className="h-5 w-5 text-romance" /> Roses you got</h2>
          <ul className="space-y-3">
            {d.hearts.map((h) => (
              <li key={h.from_id} className="rounded-2xl border border-romance/40 bg-card p-4">
                <div className="flex items-center gap-3">
                  <MemberAvatar name={h.who.username} path={h.who.photo_path} className="h-12 w-12 rounded-full text-xl" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 font-semibold">{h.who.username}{h.who.verified && <VerifiedBadge />} <span className="font-normal text-muted-foreground">sent you a rose</span></p>
                    <p className="text-sm text-muted-foreground">{place(h.who)}</p>
                  </div>
                </div>
                {h.note && <p className="mt-3 text-secondary-foreground">“{h.note}”</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {d && (d.incoming.length > 0 || d.outgoing.length > 0) && (
      <section>
        <h2 className="mb-3 font-display text-lg font-semibold">Pending requests</h2>
        {d.incoming.length === 0 ? (
          <p className="text-muted-foreground">No new requests.</p>
        ) : (
          <ul className="space-y-3">
            {d.incoming.map((r) => (
              <li key={r.id} className="rounded-2xl border border-romance/40 bg-card p-4">
                <div className="flex items-center gap-3">
                  <MemberAvatar name={r.who.username} path={r.who.photo_path} className="h-12 w-12 rounded-full text-xl" />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 font-semibold">{r.who.username}{r.who.verified && <VerifiedBadge />}</p>
                    <p className="text-sm text-muted-foreground">{place(r.who)}</p>
                  </div>
                </div>
                {r.note && <p className="mt-3 text-secondary-foreground">“{r.note}”</p>}
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <button onClick={() => answer(r.id, "accepted")} className="min-h-12 rounded-2xl bg-romance font-semibold text-romance-foreground">Accept</button>
                  <button onClick={() => answer(r.id, "declined")} className="min-h-12 rounded-2xl border border-border-strong">Decline</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {d.outgoing.length > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">Waiting on: {d.outgoing.map((r) => r.who.username).join(", ")}</p>
        )}
      </section>
      )}
      <section>
        <h2 className="mb-3 font-display text-lg font-semibold">Chats</h2>
        {d && d.chats.length === 0 ? (
          <p className="text-muted-foreground">No chats yet. <Link to="/members" className="text-primary underline">Find members near you</Link>.</p>
        ) : (
          <ul className="space-y-2">
            {d?.chats.map((c) => (
              <li key={c.id}>
                <Link to="/messages/$chatId" params={{ chatId: c.id }} className={`flex min-h-16 items-center gap-3 rounded-2xl border bg-surface-2 p-3 hover:bg-card ${c.unread ? "border-accent" : "border-border"}`}>
                  <MemberAvatar name={c.who.username} path={c.who.photo_path} className="h-11 w-11 rounded-full text-lg" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 font-semibold">{c.who.username}{c.who.verified && <VerifiedBadge />}
                      {c.last && <span className="ml-auto text-xs font-normal text-muted-foreground">{ago(c.last.at)}</span>}</p>
                    <p className={`truncate text-sm ${c.unread ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                      {c.ended_at ? "Chat ended" : c.last ? `${c.last.mine ? "You: " : ""}${c.last.audio ? "Voice note" : c.last.body}` : place(c.who)}
                    </p>
                  </div>
                  {c.unread > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground" aria-label={`${c.unread} unread`}>{c.unread}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
