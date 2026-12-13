import { BackButton } from "@/components/lobby/BackButton";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, Send, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { sendDM, reportScam, hideDMForMe, clearChatForMe } from "@/lib/dm.functions";
import { VerifiedBadge } from "@/components/lobby/VerifiedBadge";
import { mustWaitForReply } from "@/lib/dm-limit";
import { cn } from "@/lib/utils";
import { VoicePlayer, VoiceRecorder } from "@/components/lobby/VoiceNote";
import { ChatPhoto, ImagePicker } from "@/components/lobby/ChatImage";

export const Route = createFileRoute("/messages/$chatId")({
  head: () => ({
    meta: [
      { title: "Private chat | Apex Chat Date" },
      { name: "description", content: "A private chat between two verified members, protected by the scam shield." },
      { property: "og:title", content: "Private chat | Apex Chat Date" },
      { property: "og:description", content: "A private chat between two verified members, protected by the scam shield." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ChatPage,
});

type Msg = { id: string; sender_id: string; body: string; audio_path?: string | null; audio_seconds?: number | null; image_path?: string | null; status: string; offsite: boolean; created_at: string; read_at?: string | null };

function ChatPage() {
  const { chatId } = Route.useParams();
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const send = useServerFn(sendDM);
  const report = useServerFn(reportScam);
  const remove = useServerFn(hideDMForMe);
  const clearChat = useServerFn(clearChatForMe);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const endRef = useRef<HTMLDivElement>(null);

  const chatQ = useQuery({
    queryKey: ["chat", chatId, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: chat } = await supabase.from("chats").select("id, member_a, member_b, started_at, ended_at").eq("id", chatId).maybeSingle();
      if (!chat) return null;
      const otherId = chat.member_a === user!.id ? chat.member_b : chat.member_a;
      const { data: cards } = await supabase.rpc("member_cards", { _ids: [otherId] });
      return { chat, other: cards?.[0] ?? null };
    },
  });

  async function loadMsgs(): Promise<Msg[]> {
    const [{ data }, { data: hid }, { data: cl }] = await Promise.all([
      supabase.from("chat_messages").select("id, sender_id, body, audio_path, audio_seconds, image_path, status, offsite, created_at, read_at").eq("chat_id", chatId).order("created_at"),
      supabase.from("dm_hidden_messages").select("message_id"),
      supabase.from("dm_cleared_chats").select("cleared_at").eq("chat_id", chatId).maybeSingle(),
    ]);
    const hidden = new Set((hid ?? []).map((h) => h.message_id));
    const after = cl?.cleared_at ?? null;
    return (data ?? []).filter((m) => !hidden.has(m.id) && (!after || m.created_at > after));
  }

  useEffect(() => {
    if (!user) return;
    void loadMsgs().then(setMsgs);
    void supabase.rpc("mark_chat_read", { _chat_id: chatId }).then(() => window.dispatchEvent(new Event("dm-read")));
    const ch = supabase.channel(`dm-${chatId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `chat_id=eq.${chatId}` }, (p) => {
        const m = p.new as Msg;
        setMsgs((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        if (m.sender_id !== user.id) void supabase.rpc("mark_chat_read", { _chat_id: chatId }).then(() => window.dispatchEvent(new Event("dm-read")));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_messages", filter: `chat_id=eq.${chatId}` }, (p) => {
        const m = p.new as Msg;
        setMsgs((prev) => prev.map((x) => (x.id === m.id ? { ...x, ...m } : x)));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "chat_messages" }, (p) => {
        const id = (p.old as { id?: string }).id;
        if (id) setMsgs((prev) => prev.filter((x) => x.id !== id));
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [chatId, user]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [msgs.length]);

  const lastMineId = [...msgs].reverse().find((m) => m.sender_id === user?.id)?.id;
  const other = chatQ.data?.other;
  const ended = !!chatQ.data?.chat.ended_at || (chatQ.data && !other);
  const name = other?.username ?? "Member";
  const waiting = !!user && mustWaitForReply([...msgs].reverse(), user.id);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true); setNotice(null);
    try {
      const r = await send({ data: { chatId, body } });
      if (r.status === "posted") setText("");
      else if (r.status === "held") { setText(""); setNotice(r.message); 
        setMsgs(await loadMsgs());
      } else setNotice(r.message);
    } catch { setNotice("Message didn't send. Try again."); } finally { setBusy(false); }
  }

  async function sendVoice(audioPath: string, audioSeconds: number) {
    setNotice(null);
    const r = await send({ data: { chatId, body: "", audioPath, audioSeconds } });
    if (r.status !== "posted") setNotice(r.message);
  }

  async function sendPhoto(imagePath: string) {
    setNotice(null);
    const r = await send({ data: { chatId, body: "", imagePath } });
    if (r.status !== "posted") setNotice(r.message);
  }

  async function onDelete(id: string) {
    if (!window.confirm("Delete for you? The other person will still see this message.")) return;
    try {
      await remove({ data: { messageId: id } });
      setMsgs((prev) => prev.filter((x) => x.id !== id));
    } catch { toast.error("Couldn't delete. Try again."); }
  }

  async function onClear() {
    if (!window.confirm("Clear this chat for you? The other person will still see it.")) return;
    try {
      await clearChat({ data: { chatId } });
      setMsgs([]);
      toast.success("Chat cleared for you.");
    } catch { toast.error("Couldn't clear. Try again."); }
  }

  async function onReport(messageId: string) {
    try {
      await report({ data: { chatId, messageId } });
      toast.success("Thanks. The chat is ended, they're blocked and moderators will review it.");
      navigate({ to: "/messages" });
    } catch { toast.error("Couldn't send the report. Try again."); }
  }

  async function onBlock() {
    const otherId = chatQ.data ? (chatQ.data.chat.member_a === user?.id ? chatQ.data.chat.member_b : chatQ.data.chat.member_a) : null;
    if (!user || !otherId) return;
    if (!window.confirm(`Block ${name}? The chat ends and they can't message or find you. You can unblock them from your profile.`)) return;
    const { error } = await supabase.from("blocks").insert({ blocker_id: user.id, blocked_id: otherId });
    if (error && error.code !== "23505") { toast.error("Couldn't block. Try again."); return; }
    toast.success(`${name} is blocked.`);
    navigate({ to: "/messages" });
  }

  if (ready && !user) return <p className="px-4 py-16 text-center"><Link to="/join" className="text-primary underline">Log in</Link> to see this chat.</p>;
  if (chatQ.isFetched && !chatQ.data) return <p className="px-4 py-16 text-center text-secondary-foreground">Chat not found. <Link to="/messages" className="text-primary underline">Back to messages</Link></p>;

  return (
    <div className="mx-auto flex h-[calc(100dvh-4rem)] max-w-2xl flex-col">
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <BackButton fallback="/messages" className="h-12 w-12 border-0 bg-card" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 truncate font-display text-xl font-bold">{name}{other?.verified && <VerifiedBadge />}</p>
          {other && <p className="text-sm text-secondary-foreground">{other.city || other.state ? `${[other.city, other.state].filter(Boolean).join(", ")} · GPS-verified location` : "Location hidden"}</p>}
        </div>
        {!ended && <button onClick={onBlock} className="min-h-11 shrink-0 rounded-xl border border-destructive/60 px-3 text-sm text-destructive">Block</button>}
        <button onClick={onClear} className="min-h-11 shrink-0 rounded-xl border border-border px-3 text-sm text-secondary-foreground">Clear chat</button>
        <span className="hidden shrink-0 rounded-full bg-success/15 sm:inline px-3 py-1.5 text-sm font-semibold text-success">Scam shield on</span>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        <p className="px-4 text-center text-sm text-muted-foreground">Links, phone numbers and other apps unlock after 3 days of chatting. DMs are scanned for scams.</p>
        {msgs.map((m) => {
          const mine = m.sender_id === user?.id;
          const isLastMine = mine && m.id === lastMineId;
          return (
            <div key={m.id} className="space-y-2">
              <div className={cn("flex items-center gap-1", mine ? "justify-end" : "justify-start")}>
                {(
                  <button onClick={() => onDelete(m.id)} aria-label="Delete for me" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <div className={cn("max-w-[82%] rounded-2xl px-4 py-3 text-base",
                  mine ? "bg-primary text-primary-foreground" : "bg-card text-foreground", m.status === "held" && "opacity-60")}>
                  {m.audio_path ? <VoicePlayer kind="dm" id={m.id} seconds={m.audio_seconds ?? null} mine={mine} /> : m.image_path ? <><ChatPhoto kind="dm" id={m.id} />{m.body && <p className="mt-2">{m.body}</p>}</> : m.body}
                  {m.status === "held" && <p className="mt-1 text-xs font-semibold">Held for review.</p>}
                </div>
              </div>
              <p className={cn("px-2 text-xs text-muted-foreground", mine ? "text-right" : "text-left")}>
                {new Date(m.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                {mine && m.status === "posted" && isLastMine && (m.read_at ? " · Read" : " · Sent")}
              </p>
              {!mine && m.offsite && !dismissed.has(m.id) && !ended && (
                <div className="max-w-[90%] rounded-2xl border border-primary/50 bg-primary/10 p-4">
                  <p className="font-semibold text-primary">Careful: they asked you to move to another app.</p>
                  <p className="mt-2 text-sm text-secondary-foreground">Scammers move people to other apps where we can't protect you. Never send money to someone you met online.</p>
                  <div className="mt-3 flex gap-3">
                    <button onClick={() => onReport(m.id)} className="min-h-12 rounded-2xl bg-destructive px-5 font-semibold text-destructive-foreground">Report scam</button>
                    <button onClick={() => setDismissed((s) => new Set(s).add(m.id))} className="min-h-12 rounded-2xl border border-primary/40 px-5">Keep chatting</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="border-t border-border px-4 py-3">
        {notice && <p role="alert" className="mb-2 text-sm text-primary">{notice}</p>}
        {ended ? (
          <p className="text-center text-muted-foreground">This chat has ended.</p>
        ) : waiting ? (
          <p className="text-center text-secondary-foreground">Waiting for {name} to reply. You can send 2 messages before their first reply.</p>
        ) : (
          <form onSubmit={submit} className="flex gap-3">
            <ImagePicker userId={user?.id} disabled={busy} onSend={sendPhoto} />
            <VoiceRecorder userId={user?.id} disabled={busy} onSend={sendVoice} />
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder={`Message ${name}...`} aria-label={`Message ${name}`}
              className="min-h-12 flex-1 rounded-2xl border border-border-strong bg-surface-2 px-4 text-base placeholder:text-muted-foreground focus:border-primary focus:outline-none" />
            <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground disabled:opacity-50">
              <Send className="h-5 w-5" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
