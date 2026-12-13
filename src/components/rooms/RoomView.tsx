import { ReportExtras } from "@/components/lobby/ReportExtras";
import { BackButton } from "@/components/lobby/BackButton";
import { VOICE_ROOMS_ENABLED } from "@/lib/features";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, Flag, Mic, MoreHorizontal, Send, ShieldAlert, Users, Volume2, VolumeX, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { HereForTag } from "@/components/lobby/HereForTag";
import { VerifiedBadge } from "@/components/lobby/VerifiedBadge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { postRoomMessage } from "@/lib/rooms.functions";
import { BuddyList } from "./BuddyList";
import { VoicePlayer, VoiceRecorder } from "@/components/lobby/VoiceNote";
import { ChatPhoto, ImagePicker } from "@/components/lobby/ChatImage";
import { type Card, ICEBREAKERS, hereFor, place, playChime } from "./types";

type Room = { id: string; type: "interest" | "city_age"; name: string; city: string | null; state: string | null; age_group: string | null };
type Msg = { id: string; sender_id: string; body: string; audio_path?: string | null; audio_seconds?: number | null; image_path?: string | null; status: "posted" | "hidden" | "held"; created_at: string };
type Presence = { member_id: string; presence: "online" | "away" };

const CHIME_KEY = "lobby-join-chime";
const REPORT_REASONS = ["Scam or asking for money", "Harassment or creepy messages", "Fake or stolen photos", "Seems under 18", "Spam", "Something else"];

export function RoomView({ roomId }: { roomId: string }) {
  const { user, isStaff, ready } = useAuth();
  const navigate = useNavigate();
  const post = useServerFn(postRoomMessage);
  const [room, setRoom] = useState<Room | null | undefined>(undefined);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [canPost, setCanPost] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [cards, setCards] = useState<Record<string, Card>>({});
  const [people, setPeople] = useState<Presence[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [buddyOpen, setBuddyOpen] = useState(false);
  const [chime, setChime] = useState(false);
  const [ice, setIce] = useState(0);
  const [reportFor, setReportFor] = useState<Msg | null>(null);
  const [flagInfo, setFlagInfo] = useState(false);
  const chimeRef = useRef(false);
  const cardsRef = useRef(cards);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  cardsRef.current = cards;

  useEffect(() => {
    const on = localStorage.getItem(CHIME_KEY) === "1";
    setChime(on);
    chimeRef.current = on;
    setIce(Math.floor(Math.random() * ICEBREAKERS.length));
  }, []);

  const loadCards = useCallback(async (ids: string[]) => {
    const missing = [...new Set(ids)].filter((id) => !cardsRef.current[id]);
    if (!missing.length) return;
    const { data } = await supabase.rpc("member_cards", { _ids: missing });
    if (data) setCards((c) => ({ ...c, ...Object.fromEntries((data as Card[]).map((d) => [d.id, d])) }));
  }, []);

  const loadPeople = useCallback(async () => {
    const { data } = await supabase.from("room_members").select("member_id, presence, last_seen").eq("room_id", roomId).gt("last_seen", new Date(Date.now() - 60000).toISOString());
    const list = (data ?? []) as Presence[];
    setPeople(list);
    void loadCards(list.map((p) => p.member_id));
  }, [roomId, loadCards]);

  // Load room, join, fetch history, subscribe
  useEffect(() => {
    if (!ready || !user) return;
    let alive = true;
    (async () => {
      const { data: r } = await supabase.from("rooms").select("id,type,name,city,state,age_group").eq("id", roomId).maybeSingle();
      if (!alive) return;
      setRoom((r as Room) ?? null);
      if (!r) return;
      // One room at a time: leaving any other room first.
      await supabase.from("room_members").delete().eq("member_id", user.id).neq("room_id", roomId);
      const { error: jErr } = await supabase.from("room_members").upsert(
        { room_id: roomId, member_id: user.id, presence: "online", last_seen: new Date().toISOString() },
        { onConflict: "room_id,member_id" },
      );
      if (jErr) setJoinError(r.type === "city_age"
        ? "You may have been removed from this room for a while."
        : "You can't join this room right now.");
      const [{ data: allowed }, { data: history }] = await Promise.all([
        supabase.rpc("can_post_in_room", { _user_id: user.id, _room_id: roomId }),
        supabase.from("messages").select("id,sender_id,body,audio_path,audio_seconds,image_path,status,created_at").eq("room_id", roomId).order("created_at", { ascending: false }).limit(100),
      ]);
      if (!alive) return;
      setCanPost(!!allowed);
      const h = ((history ?? []) as Msg[]).reverse();
      setMsgs(h);
      void loadCards(h.map((m) => m.sender_id));
      void loadPeople();
    })();

    const ch = supabase
      .channel(`room:${roomId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `room_id=eq.${roomId}` }, (p) => {
        const m = p.new as Msg & { room_id: string };
        setMsgs((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
        void loadCards([m.sender_id]);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `room_id=eq.${roomId}` }, (p) => {
        const m = p.new as Msg;
        setMsgs((list) => list.map((x) => (x.id === m.id ? { ...x, status: m.status } : x)));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "room_members", filter: `room_id=eq.${roomId}` }, (p) => {
        if (p.eventType === "INSERT" && (p.new as Presence).member_id !== user.id && chimeRef.current) playChime();
        void loadPeople();
      })
      .on("broadcast", { event: "hide" }, ({ payload }) => setMsgs((l) => l.filter((x) => x.id !== payload.id || x.sender_id === user.id)))
      .on("broadcast", { event: "kick" }, ({ payload }) => {
        if (payload.member_id === user.id) navigate({ to: "/rooms" });
      })
      .subscribe();
    channelRef.current = ch;

    // Rejoin (upsert) so a member who was dropped while the screen was off reappears instantly.
    const vis = () => void supabase.from("room_members").upsert(
      { room_id: roomId, member_id: user.id, presence: document.hidden ? "away" : "online", last_seen: new Date().toISOString() },
      { onConflict: "room_id,member_id" },
    ).then(() => loadPeople());
    document.addEventListener("visibilitychange", vis);
    // Heartbeat: counts only include people seen in the last 15 seconds.
    const beat = setInterval(() => {
      void supabase.from("room_members").upsert(
        { room_id: roomId, member_id: user.id, presence: document.hidden ? "away" : "online", last_seen: new Date().toISOString() },
        { onConflict: "room_id,member_id" },
      );
      void loadPeople();
    }, 10000);
    // Keepalive request so mobile browsers finish the leave even while closing the page.
    let token = "";
    void supabase.auth.getSession().then(({ data }) => { token = data.session?.access_token ?? ""; });
    const leave = () => {
      const url = `${import.meta.env["VITE_SUPABASE_URL"]}/rest/v1/room_members?room_id=eq.${roomId}&member_id=eq.${user.id}`;
      try {
        void fetch(url, { method: "DELETE", keepalive: true, headers: { apikey: import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"], Authorization: `Bearer ${token || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]}` } });
      } catch { /* ignore */ }
    };
    window.addEventListener("pagehide", leave);
    return () => {
      alive = false;
      clearInterval(beat);
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", vis);
      supabase.removeChannel(ch);
      leave();
      void supabase.from("room_members").delete().eq("room_id", roomId).eq("member_id", user.id);
    };
  }, [ready, user, roomId, loadCards, loadPeople, navigate]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs.length]);

  const buddies = useMemo(
    () => people.map((p) => cards[p.member_id] && { ...cards[p.member_id], presence: p.presence }).filter(Boolean) as (Card & { presence: Presence["presence"] })[],
    [people, cards],
  );
  const modOnDuty = buddies.some((b) => b.is_staff && b.presence === "online");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setNotice(null);
    try {
      const res = await post({ data: { roomId, body } });
      if (res.status === "posted") setText("");
      else {
        setNotice(res.message);
        if (res.status === "held") setText("");
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Message didn't send. Try again.");
    } finally {
      setSending(false);
    }
  }

  async function sendVoice(audioPath: string, audioSeconds: number) {
    setNotice(null);
    const res = await post({ data: { roomId, body: "", audioPath, audioSeconds } });
    if (res.status !== "posted") setNotice(res.message);
  }

  async function sendPhoto(imagePath: string) {
    setNotice(null);
    const res = await post({ data: { roomId, body: "", imagePath } });
    if (res.status !== "posted") setNotice(res.message);
  }

  function toggleChime() {
    const next = !chime;
    setChime(next);
    chimeRef.current = next;
    localStorage.setItem(CHIME_KEY, next ? "1" : "0");
    if (next) playChime();
  }

  async function block(m: Msg) {
    if (!user) return;
    const { error } = await supabase.from("blocks").insert({ blocker_id: user.id, blocked_id: m.sender_id });
    if (!error) {
      setMsgs((l) => l.filter((x) => x.sender_id !== m.sender_id));
      setPeople((l) => l.filter((x) => x.member_id !== m.sender_id));
      setNotice(`Blocked ${cards[m.sender_id]?.username ?? "member"}. You won't see each other's messages.`);
    }
  }

  async function hide(m: Msg) {
    const { error } = await supabase.from("messages").update({ status: "hidden" }).eq("id", m.id);
    if (!error) void channelRef.current?.send({ type: "broadcast", event: "hide", payload: { id: m.id } });
  }

  async function restrict(m: Msg, kind: "mute" | "kick") {
    if (!user) return;
    const until = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const { error } = await supabase.from("room_bans").insert({ room_id: roomId, member_id: m.sender_id, kind, until, by_id: user.id });
    if (error) return setNotice("That didn't work. Try again.");
    if (kind === "kick") {
      await supabase.from("room_members").delete().eq("room_id", roomId).eq("member_id", m.sender_id);
      void channelRef.current?.send({ type: "broadcast", event: "kick", payload: { member_id: m.sender_id } });
    }
    setNotice(`${cards[m.sender_id]?.username ?? "Member"} ${kind === "kick" ? "was removed" : "was muted"} for 1 hour.`);
  }

  if (ready && !user)
    return (
      <Shell>
        <div className="m-auto max-w-sm p-6 text-center">
          <h1 className="text-2xl font-bold">Log in to join the room</h1>
          <p className="mt-2 text-secondary-foreground">Rooms are for verified members only.</p>
          <Link to="/join" className="mt-6 flex min-h-12 items-center justify-center rounded-xl bg-primary font-semibold text-primary-foreground">Log in or join</Link>
        </div>
      </Shell>
    );
  if (room === null)
    return (
      <Shell>
        <div className="m-auto p-6 text-center">
          <h1 className="text-2xl font-bold">Room not found</h1>
          <Link to="/rooms" className="mt-4 inline-block text-primary underline">Back to rooms</Link>
        </div>
      </Shell>
    );

  const title = room?.type === "city_age" ? `${room.city}, ${room.state} · ${room.age_group}` : room?.name ?? "Loading…";

  return (
    <Shell>
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <BackButton fallback="/rooms" className="h-12 w-12 border-0 bg-card" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl font-bold">{title}</h1>
          <p className="flex items-center gap-1.5 text-sm text-success">
            <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
            Live{modOnDuty ? " · Moderator on duty" : ""}
          </p>
        </div>
        <button onClick={toggleChime} aria-pressed={chime} aria-label={chime ? "Turn off join chime" : "Turn on join chime"} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-card">
          {chime ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </button>
        <button onClick={() => setBuddyOpen((o) => !o)} aria-pressed={buddyOpen} aria-label="Buddy List" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${buddyOpen ? "border border-romance bg-romance-soft text-romance" : "bg-card"}`}>
          <Users className="h-5 w-5" />
        </button>
      </header>

      <div className="relative flex min-h-0 flex-1">
        <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <div className="flex items-start gap-3 rounded-xl border border-alert/50 bg-card p-3 text-sm" role="note">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-alert" aria-hidden />
            <p><span className="font-semibold">Scam warning:</span> Nobody from Apex Chat Date will ask for money, gift cards or crypto. Never move to another app for someone you just met.</p>
          </div>

          {VOICE_ROOMS_ENABLED && (<Link to="/rooms/$roomId/voice" params={{ roomId }} className="flex min-h-14 items-center gap-3 rounded-xl border border-romance/60 bg-card px-4 py-3">
            <Mic className="h-5 w-5 shrink-0 text-romance" aria-hidden />
            <span className="min-w-0 flex-1"><span className="font-semibold">Voice room</span> · Talk live with this room</span>
            <span className="font-semibold text-romance">Join</span>
          </Link>)}

          <div className="rounded-2xl border border-romance/40 bg-romance-soft p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-romance">Icebreaker</p>
            <p className="mt-2 font-display text-lg font-semibold">{ICEBREAKERS[ice]}</p>
            <div className="mt-3 flex gap-3">
              <button disabled={!canPost} onClick={() => { setText(`${ICEBREAKERS[ice]} `); inputRef.current?.focus(); }} className="min-h-11 rounded-xl bg-romance px-5 font-semibold text-romance-foreground disabled:opacity-50">Answer</button>
              <button onClick={() => setIce((i) => (i + 1) % ICEBREAKERS.length)} className="min-h-11 rounded-xl border border-romance/40 px-5">New question</button>
            </div>
          </div>

          <div className="mt-auto" />
          {msgs.length === 0 && room && <p className="text-center text-sm text-muted-foreground">It's quiet in here. Say hi and get it going.</p>}
          {msgs.map((m) => {
            const c = cards[m.sender_id];
            const mine = m.sender_id === user?.id;
            return (
              <article key={m.id} className="group flex gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2 font-semibold text-primary" aria-hidden>
                  {c?.username?.[0]?.toUpperCase() ?? "?"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
                    <span className="font-semibold">{c?.username ?? "Member"}</span>
                    {c?.verified && <VerifiedBadge />}
                    {c && place(c) && <span className="text-muted-foreground">· {place(c)}</span>}
                    {c && <HereForTag kind={hereFor(c.here_for)} />}
                  </div>
                  <div className="mt-1 flex items-start gap-1">
                    <div className={`max-w-[85%] whitespace-pre-wrap break-words rounded-xl bg-card px-3 py-2 ${m.status !== "posted" ? "opacity-60" : ""}`}>{m.audio_path ? <VoicePlayer kind="room" id={m.id} seconds={m.audio_seconds ?? null} /> : m.image_path ? <ChatPhoto kind="room" id={m.id} /> : m.body}</div>
                    {!mine && (
                      <DropdownMenu>
                        <DropdownMenuTrigger aria-label="Message options" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-card">
                          <MoreHorizontal className="h-5 w-5" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setReportFor(m)}>Report</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => void block(m)}>Block</DropdownMenuItem>
                          {isStaff && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onSelect={() => void hide(m)}>Hide message</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => void restrict(m, "mute")}>Mute 1 hour</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => void restrict(m, "kick")}>Kick 1 hour</DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                  {m.status === "held" && <p className="mt-1 text-xs text-alert">Held for review</p>}
                  {m.status === "hidden" && <p className="mt-1 text-xs text-alert">Hidden by a moderator</p>}
                </div>
              </article>
            );
          })}
        </div>

        {buddyOpen && (
          <div className="absolute inset-y-2 right-2 z-10 w-[min(20rem,85%)] lg:static lg:inset-auto lg:m-2 lg:w-72">
            <BuddyList buddies={buddies} onClose={() => setBuddyOpen(false)} />
          </div>
        )}
      </div>

      {(notice || joinError || (room && !canPost)) && (
        <div className="flex items-start justify-between gap-3 border-t border-border bg-card px-4 py-2 text-sm text-secondary-foreground" role="status">
          <p>{notice ?? joinError ?? "You can't post here right now."}</p>
          {notice && <button onClick={() => setNotice(null)} aria-label="Dismiss" className="flex h-11 w-11 shrink-0 items-center justify-center"><X className="h-4 w-4" /></button>}
        </div>
      )}

      <form onSubmit={send} className="flex items-center gap-3 border-t border-border p-4">
        <button type="button" onClick={() => setFlagInfo(true)} aria-label="Report a problem" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border">
          <Flag className="h-5 w-5" />
        </button>
        <ImagePicker userId={user?.id} disabled={!canPost} onSend={sendPhoto} />
        <VoiceRecorder userId={user?.id} disabled={!canPost} onSend={sendVoice} />
        <label htmlFor="room-input" className="sr-only">Message</label>
        <input id="room-input" ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} disabled={!canPost} placeholder="Say hi to the room..."
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-border bg-card px-4 text-base placeholder:text-muted-foreground focus:border-primary focus:outline-none disabled:opacity-50" />
        <button type="submit" disabled={!canPost || sending || !text.trim()} aria-label="Send" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground disabled:opacity-50">
          <Send className="h-5 w-5" />
        </button>
      </form>

      <ReportDialog msg={reportFor} name={reportFor ? cards[reportFor.sender_id]?.username : undefined} roomId={roomId}
        onClose={(done) => { setReportFor(null); if (done) setNotice("Thanks. A moderator will take a look."); }} />
      <Dialog open={flagInfo} onOpenChange={setFlagInfo}>
        <DialogContent>
          <DialogHeader><DialogTitle>Report a problem</DialogTitle></DialogHeader>
          <p className="text-secondary-foreground">To report someone, tap the three dots next to their message. For anything else, our team can help.</p>
          <Link to="/support" className="flex min-h-12 items-center justify-center rounded-xl bg-primary font-semibold text-primary-foreground">Contact support</Link>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}

function ReportDialog({ msg, name, roomId, onClose }: { msg: Msg | null; name?: string | undefined; roomId: string; onClose: (done: boolean) => void }) {
  const { user } = useAuth();
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]!);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [outcome, setOutcome] = useState("");
  async function submit() {
    if (!msg || !user) return;
    setBusy(true);
    const { error } = await supabase.from("reports").insert({
      reporter_id: user.id, reported_id: msg.sender_id, reason, location: `room:${roomId}`, message_ids: [msg.id], notes: notes.trim() || null, desired_outcome: outcome || null,
    });
    setBusy(false);
    onClose(!error);
  }
  return (
    <Dialog open={!!msg} onOpenChange={(o) => !o && onClose(false)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Report {name ?? "this member"}</DialogTitle></DialogHeader>
        <fieldset className="space-y-2">
          <legend className="sr-only">Reason</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border px-3">
              <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="accent-primary" />
              {r}
            </label>
          ))}
        </fieldset>
        <ReportExtras notes={notes} setNotes={setNotes} outcome={outcome} setOutcome={setOutcome} />
        <button onClick={submit} disabled={busy} className="min-h-12 rounded-xl bg-primary font-semibold text-primary-foreground disabled:opacity-50">Send report</button>
      </DialogContent>
    </Dialog>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex h-[calc(100dvh-4rem)] w-full max-w-5xl flex-col">{children}</div>;
}
