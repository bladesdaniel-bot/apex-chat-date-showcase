import { ReportExtras } from "@/components/lobby/ReportExtras";
import { PhotoGallery } from "@/components/lobby/PhotoGallery";
import { VerifiedSelfie } from "@/components/lobby/VerifiedSelfie";
import { bodyTypeLabel, genderLabel, GENDERS, lookingToMeetLabel } from "@/lib/body-type";
import { createFileRoute, Link, useRouter, useNavigate } from "@tanstack/react-router";
import { sendDM } from "@/lib/dm.functions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, MapPin, Rose, UserPlus, Users } from "lucide-react";
import { useFriends } from "@/hooks/use-friends";
import { sendHeart } from "@/lib/hearts.functions";
import { useEffect, useMemo, useState } from "react";
import { recordProfileView } from "@/lib/views.functions";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { distanceLabel } from "@/lib/distance";
import { listMembers, openDirectChat, type DirectoryMember } from "@/lib/members.functions";
import { GuestMembers } from "@/components/lobby/GuestMembers";
import { HereForTag } from "@/components/lobby/HereForTag";
import { VerifiedBadge } from "@/components/lobby/VerifiedBadge";
import { MemberAvatar, activeLabel, isOnline as isRecent } from "@/components/lobby/Avatar";
import { useOnlineIds } from "@/components/lobby/PresenceHeartbeat";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { US_STATES } from "@/lib/us-states";
import { filterMembers, wantsNear } from "@/lib/member-search";

export const Route = createFileRoute("/members")({
  head: () => ({
    meta: [
      { title: "Members near you | Apex Chat Date" },
      { name: "description", content: "Browse verified members near you and message them instantly." },
      { property: "og:title", content: "Members near you | Apex Chat Date" },
      { property: "og:description", content: "Browse verified members near you and message them instantly." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { view?: string } => (typeof s["view"] === "string" ? { view: s["view"] } : {}),
  component: MembersPage,
});

const AGES = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"] as const;
const HERE = [
  { v: "all", l: "Everyone" }, { v: "dating", l: "Dating" }, { v: "friends", l: "Friends" }, { v: "just_chatting", l: "Just chatting" },
] as const;
const tag = (h: DirectoryMember["here_for"]) => (h === "just_chatting" ? "chatting" : h);
const place = (m: DirectoryMember) => [m.city, m.state].filter(Boolean).join(", ") || "Location hidden";
const dash = (s: string | null) => (s ?? "").replace("-", "–");

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active}
      className={cn("min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium",
        active ? "border-primary bg-primary/15 text-primary" : "border-border-strong bg-surface-2 text-secondary-foreground hover:bg-card")}>
      {children}
    </button>
  );
}

function MembersPage() {
  const live = useOnlineIds();
  const isOnline = (m: { id: string; last_active: string }) => live.has(m.id) || isRecent(m.last_active);
  const { ready, member, refresh , pendingReview } = useAuth();
  const canUse = !!member?.verified || pendingReview;
  const router = useRouter();
  const fetchMembers = useServerFn(listMembers);
  const q = useQuery({ queryKey: ["members-directory"], queryFn: () => fetchMembers(), enabled: canUse, refetchInterval: 60000 });
  const [st, setSt] = useState("all");
  const [search, setSearch] = useState("");
  const [age, setAge] = useState<string>("all");
  const [here, setHere] = useState<string>("all");
  const [gender, setGender] = useState<string>("all");
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [nearMe, setNearMe] = useState(false);
  const [radius, setRadius] = useState<number | null>(null);
  const [favOnly, setFavOnly] = useState(false);
  const fr = useFriends();
  const [open, setOpen] = useState<DirectoryMember | null>(null);
  const { view } = Route.useSearch();
  const nav = useNavigate();
  useEffect(() => {
    if (!view || !q.data) return;
    const hit = q.data.find((x) => x.id === view);
    if (hit) setOpen(hit); else toast.error("That profile isn't available.");
    nav({ to: "/members", search: {}, replace: true });
  }, [view, q.data]);

  const all = q.data ?? [];
  const term = search.trim().toLowerCase();
  const filters = { state: st, term, age, here, gender, onlineOnly, nearMe, radius };
  const wants = wantsNear(filters);
  const list = filterMembers(all, filters).filter((m) => !favOnly || fr.friendIds.has(m.id) || fr.incoming.includes(m.id));
  const onlineCount = list.filter((m) => isOnline(m)).length;
  // Nobody has a measurable distance yet, so "near me" can't work until location is verified.
  const noDistance = wants && all.every((m) => m.miles == null);
  const meLocated = !!member?.location_verified_at;

  async function toggleHidden() {
    if (!member) return;
    const { error } = await supabase.from("members").update({ hidden_from_browse: !member.hidden_from_browse }).eq("id", member.id);
    if (error) { toast.error("Couldn't change that. Try again."); return; }
    await refresh();
    toast.success(member.hidden_from_browse ? "You're visible again." : "You're hidden from Members near you.");
  }

  if (ready && !member) {
    return (
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-6">
        <h1 className="font-display text-3xl font-bold">Meet verified members</h1>
        <p className="mt-2 text-secondary-foreground">Look around for free. Join and get verified to message, send roses and chat.</p>
        <div className="mt-4 flex gap-2">
          <Link to="/join" className="inline-flex min-h-12 items-center rounded-2xl bg-primary px-6 font-semibold text-primary-foreground">Verify and join</Link>
          <Link to="/join" search={{ mode: "login" }} className="inline-flex min-h-12 items-center rounded-2xl border border-border-strong px-6 font-medium">Log in</Link>
        </div>
        <div className="mt-6"><GuestMembers /></div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl pb-28">
      <div className="space-y-3 border-b border-border px-4 pb-4 pt-4">
        <div className="flex items-center gap-3">
          <button onClick={() => router.history.back()} aria-label="Back" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-card"><ChevronLeft className="h-5 w-5" /></button>
          <h1 className="font-display text-3xl font-bold">Members near you</h1>
        </div>
        <div className="flex gap-2">
          <select value={st} onChange={(e) => setSt(e.target.value)} aria-label="State"
            className="min-h-12 flex-1 rounded-2xl border border-border-strong bg-surface-2 px-4 text-base">
            <option value="all">All states</option>
            {Object.entries(US_STATES).sort((x, y) => x[1].localeCompare(y[1])).map(([c, n]) => <option key={c} value={c}>{n}</option>)}
          </select>
          <button onClick={() => setOnlineOnly((v) => !v)} aria-pressed={onlineOnly}
            className={cn("flex min-h-12 items-center gap-2 rounded-2xl border px-4 text-sm font-medium",
              onlineOnly ? "border-success bg-success/10 text-success" : "border-border-strong bg-surface-2")}>
            <span className="h-2.5 w-2.5 rounded-full bg-success" /> Online only
          </button>
        </div>
        <div className="flex gap-2">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={'Search city, state, username — or "near me"'}
            aria-label="Search members" className="min-h-12 min-w-0 flex-1 rounded-2xl border border-border-strong bg-surface-2 px-4 text-base" />
          <button onClick={() => setNearMe((v) => !v)} aria-pressed={nearMe}
            className={cn("flex min-h-12 shrink-0 items-center gap-2 rounded-2xl border px-4 text-sm font-medium",
              nearMe ? "border-primary bg-primary/15 text-primary" : "border-border-strong bg-surface-2 text-secondary-foreground hover:bg-card")}>
            <MapPin className="h-4 w-4" aria-hidden /> Near me
          </button>
          <button onClick={() => setFavOnly((v) => !v)} aria-pressed={favOnly}
            className={cn("flex min-h-12 shrink-0 items-center gap-2 rounded-2xl border px-4 text-sm font-medium",
              favOnly ? "border-primary bg-primary/15 text-primary" : "border-border-strong bg-surface-2 text-secondary-foreground hover:bg-card")}>
            <Users className="h-4 w-4" aria-hidden /> Friends{fr.incoming.length > 0 && <span className="rounded-full bg-romance px-2 text-xs font-bold text-background">{fr.incoming.length}</span>}
          </button>
        </div>
        {wants && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {([null, 5, 25, 50, 100] as const).map((r) => (
              <Pill key={String(r)} active={radius === r} onClick={() => setRadius(r)}>{r == null ? "Any distance" : `Within ${r} miles`}</Pill>
            ))}
          </div>
        )}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <Pill active={age === "all"} onClick={() => setAge("all")}>All ages</Pill>
          {AGES.map((a) => <Pill key={a} active={age === a} onClick={() => setAge(a)}>{dash(a)}</Pill>)}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {HERE.map((h) => <Pill key={h.v} active={here === h.v} onClick={() => setHere(h.v)}>{h.l}</Pill>)}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <Pill active={gender === "all"} onClick={() => setGender("all")}>All genders</Pill>
          {GENDERS.map((g) => <Pill key={g.v} active={gender === g.v} onClick={() => setGender(g.v)}>{g.v === "man" ? "Men" : g.v === "woman" ? "Women" : g.label}</Pill>)}
        </div>
      </div>

      <div className="px-4 pt-4">
        {!canUse ? (
          <p className="text-secondary-foreground">Get verified to see members near you.</p>
        ) : q.isLoading ? (
          <p className="text-muted-foreground">Loading members…</p>
        ) : q.isError ? (
          <p className="text-destructive">Couldn't load members. Pull to refresh or try again.</p>
        ) : (
          <>
            <p className="mb-4 text-muted-foreground">{list.length} verified {list.length === 1 ? "member" : "members"} · {onlineCount} online now{wants ? " · nearest first" : ""}</p>
            {list.length === 0 ? (
              noDistance && !meLocated ? (
                <div className="rounded-2xl border border-border bg-card p-6 text-center text-secondary-foreground">
                  <p>We can't measure distance yet. Verify your location to see who's near you.</p>
                  <Link to="/location" className="mt-4 inline-flex min-h-11 items-center rounded-2xl bg-primary px-5 font-semibold text-primary-foreground">Verify your location</Link>
                </div>
              ) : noDistance ? (
                <p className="rounded-2xl border border-border bg-card p-6 text-center text-secondary-foreground">
                  No one else has shared their location yet. Try All states, or search a city or state name.
                </p>
              ) : (
                <p className="rounded-2xl border border-border bg-card p-6 text-center text-secondary-foreground">{favOnly ? "No friends yet. Open a profile and tap Add friend." : "No members match yet. Try fewer filters."}</p>
              )
            ) : (
              <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                {list.map((m) => {
                  const on = isOnline(m);
                  return (
                    <li key={m.id}>
                      <button onClick={() => setOpen(m)} className="w-full rounded-2xl border border-border bg-surface-2 p-3 text-left hover:border-border-strong">
                        <div className="relative">
                          <MemberAvatar name={m.username} path={m.photo_path} className="aspect-[4/5] w-full rounded-xl text-4xl" />
                          <span className={cn("absolute right-2 top-2 h-3 w-3 rounded-full", on ? "bg-success" : "bg-destructive")} aria-label={on ? "Online" : "Offline"} />
                        </div>
                        <p className="mt-3 flex items-center gap-1 truncate font-semibold">{m.username}{m.verified && <VerifiedBadge />}{fr.friendIds.has(m.id) && <Users className="h-4 w-4 shrink-0 text-primary" aria-label="Friend" />}{fr.incoming.includes(m.id) && <span className="shrink-0 rounded-full bg-romance/20 px-2 text-xs text-romance">Wants to be friends</span>}</p>
                        <p className="truncate text-sm text-muted-foreground">{genderLabel(m.gender) ? `${genderLabel(m.gender)} · ` : ""}{m.age != null ? `${m.age} · ` : ""}{place(m)}</p>
                        {lookingToMeetLabel(m.looking_to_meet) && <p className="truncate text-sm text-romance">Seeking {lookingToMeetLabel(m.looking_to_meet)}</p>}
                        {m.miles != null && <p className="truncate text-sm text-secondary-foreground">{distanceLabel(m.miles)}</p>}
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <HereForTag kind={tag(m.here_for)} />
                          <span className={cn("truncate text-xs", on ? "text-success" : "text-muted-foreground")}>{on ? "Online" : activeLabel(m.last_active)}</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>

      {member && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
            <p className="text-sm text-secondary-foreground">
              {member.hidden_from_browse ? "You're hidden from Members near you" : "You're visible to verified members near you"}
            </p>
            <button onClick={toggleHidden} className="min-h-11 shrink-0 rounded-2xl border border-border-strong px-4 font-medium hover:bg-card">
              {member.hidden_from_browse ? "Show me" : "Hide me"}
            </button>
          </div>
        </div>
      )}

      <ProfileSheet m={open} onClose={() => setOpen(null)} />
    </div>
  );
}

const REPORT_REASONS = ["Scam or asking for money", "Fake profile", "Harassment", "Underage", "Something else"];

function ProfileSheet({ m, onClose }: { m: DirectoryMember | null; onClose: () => void }) {
  const live = useOnlineIds();
  const { user } = useAuth();
  const qc = useQueryClient();
  const open = useServerFn(openDirectChat);
  const dm = useServerFn(sendDM);
  const navigate = useNavigate();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [rNotes, setRNotes] = useState("");
  const [rOutcome, setROutcome] = useState("");
  const [reason, setReason] = useState(REPORT_REASONS[0]!);
  const fr = useFriends();
  const fState = m ? fr.stateOf(m.id) : "none";
  async function friendAct(kind: "send" | "accept" | "remove") {
    if (!m) return;
    try {
      await fr[kind](m.id);
      const msg = { send: `Friend request sent to ${m.username}.`, accept: `You and ${m.username} are now friends.`,
        remove: fState === "friends" ? `${m.username} removed from friends.` : fState === "received" ? "Request declined." : "Request canceled." }[kind];
      toast.success(msg);
    } catch { toast.error("Couldn't update friends. Try again."); }
  }

  function close() { setNote(""); setErr(null); setReporting(false); onClose(); }

  async function request() {
    if (!m || busy) return;
    setBusy(true); setErr(null);
    try {
      const r = await open({ data: { toId: m.id } });
      if (!r.ok) { setErr(r.message); return; }
      if (note.trim()) {
        const s = await dm({ data: { chatId: r.chatId, body: note.trim() } });
        if (s.status === "denied" || s.status === "blocked") { setErr(s.message); return; }
      }
      close();
      navigate({ to: "/messages/$chatId", params: { chatId: r.chatId } });
    } catch { setErr("Couldn't open the chat. Try again."); } finally { setBusy(false); }
  }
  const heart = useServerFn(sendHeart);
  async function giveHeart() {
    if (!m) return;
    setBusy(true); setErr(null);
    try {
      const r = await heart({ data: { toId: m.id, note } });
      if (!r.ok) { setErr(r.message); return; }
      toast.success(`Rose sent to ${m.username}.`);
      close();
    } catch { setErr("Rose didn't send. Try again."); } finally { setBusy(false); }
  }
  async function block() {
    if (!m || !user) return;
    const { error } = await supabase.from("blocks").insert({ blocker_id: user.id, blocked_id: m.id });
    setConfirmBlock(false);
    if (error && error.code !== "23505") { toast.error("Couldn't block. Try again."); return; }
    toast.success(`${m.username} is blocked.`);
    qc.invalidateQueries({ queryKey: ["members-directory"] });
    close();
  }
  async function report() {
    if (!m || !user) return;
    const { error } = await supabase.from("reports").insert({ reporter_id: user.id, reported_id: m.id, reason, location: "members", notes: rNotes.trim() || null, desired_outcome: rOutcome || null });
    if (error) { toast.error("Report didn't send. Try again."); return; }
    toast.success("Thanks. Our team will review it.");
    close();
  }

  const logView = useServerFn(recordProfileView);
  useEffect(() => { if (m) logView({ data: { viewedId: m.id } }).catch(() => {}); }, [m?.id]);
  const on = m ? live.has(m.id) || isRecent(m.last_active) : false;
  return (
    <>
      <Sheet open={!!m} onOpenChange={(o) => !o && close()}>
        <SheetContent side="bottom" className="mx-auto max-h-[90vh] max-w-xl overflow-y-auto rounded-t-3xl border-border bg-card px-5 pb-6">
          {m && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center gap-4">
                <div className="relative shrink-0"><MemberAvatar name={m.username} path={m.photo_path} className="h-20 w-20 shrink-0 rounded-full border-2 border-romance text-3xl" /><span className={cn("absolute bottom-1 right-1 h-4 w-4 rounded-full border-2 border-card", on ? "bg-success" : "bg-destructive")} aria-label={on ? "Online" : "Offline"} /></div>
                <div className="min-w-0">
                  <SheetTitle className="flex items-center gap-1 font-display text-2xl font-bold">{m.username}{m.verified && <VerifiedBadge />}</SheetTitle>
                  {m.first_name && <p className="text-lg">{m.first_name}</p>}
                  {(genderLabel(m.gender) || lookingToMeetLabel(m.looking_to_meet)) && <p className="font-medium">{genderLabel(m.gender) ?? "Member"}{lookingToMeetLabel(m.looking_to_meet) ? ` seeking ${lookingToMeetLabel(m.looking_to_meet)}` : ""}</p>}
                  <p className="text-sm text-secondary-foreground">{m.age != null ? `${m.age} · ` : ""}{place(m)} · {on ? "Online" : activeLabel(m.last_active)}{m.miles != null ? ` · ${distanceLabel(m.miles)}` : ""}</p>
                  <HereForTag kind={tag(m.here_for)} className="mt-1" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {fState === "none" && <button onClick={() => friendAct("send")} className="flex min-h-12 items-center gap-2 rounded-2xl border border-primary px-4 font-medium text-primary"><UserPlus className="h-5 w-5" aria-hidden /> Add friend</button>}
                {fState === "sent" && <button onClick={() => friendAct("remove")} className="min-h-12 rounded-2xl border border-border-strong px-4 text-secondary-foreground">Request sent · Cancel</button>}
                {fState === "received" && <>
                  <button onClick={() => friendAct("accept")} className="min-h-12 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground">Accept friend request</button>
                  <button onClick={() => friendAct("remove")} className="min-h-12 rounded-2xl border border-border-strong px-4 text-secondary-foreground">Decline</button>
                </>}
                {fState === "friends" && <button onClick={() => friendAct("remove")} className="flex min-h-12 items-center gap-2 rounded-2xl border border-border-strong px-4 text-secondary-foreground"><Users className="h-5 w-5 text-primary" aria-hidden /> Friends · Remove</button>}
              </div>
              {bodyTypeLabel(m.body_type) && <p className="text-secondary-foreground">Body type: <span className="text-foreground">{bodyTypeLabel(m.body_type)}</span></p>}
              {m.bio && <div><p className="text-sm font-semibold text-secondary-foreground">About me</p><p className="whitespace-pre-line text-lg">{m.bio}</p></div>}
              {lookingToMeetLabel(m.looking_to_meet) && <div><p className="text-sm font-semibold text-secondary-foreground">Looking to meet</p><p className="text-lg">{lookingToMeetLabel(m.looking_to_meet)}</p></div>}
              {m.looking_for && <div><p className="text-sm font-semibold text-secondary-foreground">What I'm looking for</p><p className="whitespace-pre-line text-lg">{m.looking_for}</p></div>}
              <VerifiedSelfie path={m.selfie_path} takenAt={m.selfie_taken_at} />
              <PhotoGallery memberId={m.id} />
              {reporting ? (
                <div className="space-y-2">
                  <p className="font-semibold">Why are you reporting {m.username}?</p>
                  {REPORT_REASONS.map((r) => (
                    <label key={r} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border px-3">
                      <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="accent-primary" />{r}
                    </label>
                  ))}
                  <ReportExtras notes={rNotes} setNotes={setRNotes} outcome={rOutcome} setOutcome={setROutcome} />
                  <button onClick={report} className="min-h-12 w-full rounded-2xl bg-primary font-semibold text-primary-foreground">Send report</button>
                  <button onClick={() => setReporting(false)} className="min-h-11 w-full text-secondary-foreground">Back</button>
                </div>
              ) : (
                <>
                  <label className="block">
                    <span className="mb-2 flex justify-between"><span className="font-semibold">Message (optional)</span><span className="text-sm text-muted-foreground">{note.length}/200</span></span>
                    <textarea value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Say hi and why you want to chat..."
                      className="w-full rounded-2xl border border-border-strong bg-surface-2 p-4 text-base placeholder:text-muted-foreground focus:border-primary focus:outline-none" />
                  </label>
                  {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
                  <button onClick={request} disabled={busy} className="min-h-14 w-full rounded-2xl bg-primary text-lg font-semibold text-primary-foreground disabled:opacity-50">
                    {busy ? "Opening…" : note.trim() ? "Send message" : "Message"}
                  </button>
                  <button onClick={giveHeart} disabled={busy} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-romance text-lg font-semibold text-romance-foreground disabled:opacity-50">
                    <Rose className="h-6 w-6" strokeWidth={2.25} /> Send a rose{note ? " with note" : ""}
                  </button>
                  <p className="text-center text-sm text-muted-foreground">
                    {on ? `${m.username} is online now.` : `${m.username} is offline. They'll see your message next time they log in.`}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => setConfirmBlock(true)} className="min-h-12 rounded-2xl border border-destructive/60 text-destructive">Block</button>
                    <button onClick={() => setReporting(true)} className="min-h-12 rounded-2xl border border-border-strong">Report</button>
                  </div>
                  <button onClick={close} className="min-h-11 w-full text-secondary-foreground">Close</button>
                </>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
      <AlertDialog open={confirmBlock} onOpenChange={setConfirmBlock}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Block {m?.username}?</AlertDialogTitle>
            <AlertDialogDescription>You won't see each other anywhere on Apex Chat Date. They won't be told.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={block} className="min-h-11 bg-destructive text-destructive-foreground">Block</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
