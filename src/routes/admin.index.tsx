import { cn } from "@/lib/utils";
import { openDirectChat } from "@/lib/members.functions";
import { listReports, resolveReport, getReportChat } from "@/lib/reports.functions";
import { listGuestTickets, solveGuestTicket } from "@/lib/guest-support.functions";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Volume2, VolumeX, X } from "lucide-react";
import { actOnDispute, actOnFlag, getAdminDashboard, getAlertPulse, getFlagContext, getRoomMonitor, staffSetMessageStatus, actOnReport, replyToTicket, setTicketStatus, listStaffTeam, setStaffRole, listMembersAdmin, getMemberAdmin } from "@/lib/admin.functions";
import { staffNeedsBirthDate } from "@/lib/admin.functions";
import { IdCheckSwitch } from "@/components/lobby/IdCheckSwitch";
import { MaintenanceSwitch } from "@/components/lobby/MaintenanceSwitch";
import { StaffBirthForm } from "@/components/lobby/StaffBirthForm";
import { MemberAccountControls } from "@/components/lobby/MemberAccountControls";
import { ADMIN_IDLE_MS } from "@/lib/admin-lock";
import { SUPPORT_TOPICS } from "@/lib/support";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { GhostButton, PrimaryButton } from "@/components/lobby/ui";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Admin | Apex Chat Date" },
      { name: "description", content: "Moderation and member tools." },
      { property: "og:title", content: "Admin | Apex Chat Date" },
      { property: "og:description", content: "Moderation and member tools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

type Pending = { id: string; member_id: string; created_at: string; type: string; id_photo_path: string | null; selfie_path: string | null; username?: string | undefined };

type Dash = Awaited<ReturnType<typeof getAdminDashboard>>;

const TOPIC_ORDER = ["Safety", "Billing", "Verification", "Something's broken", "Account locked"];
const STATUS_LABEL: Record<string, string> = { open: "Open", waiting_on_member: "Waiting on member", solved: "Solved" };
const TRIGGERS = [
  "GPS and internet in different states 3+ times in 7 days",
  "Internet connection outside the US",
  "Impossible travel between two checks",
  "Mock-location setting turned on",
  "Traveling 300+ miles since the last check (alert only, account stays active)",
  "A VPN by itself is low risk",
];

function AdminPage() {
  const { ready, isStaff, signOut } = useAuth();
  const navigate = useNavigate();
  const [aal2, setAal2] = useState<boolean | null>(null);
  const needsBirthFn = useServerFn(staffNeedsBirthDate);
  const [needsBirth, setNeedsBirth] = useState<boolean | null>(null);
  useEffect(() => {
    if (!ready || !isStaff) return;
    needsBirthFn().then((r) => setNeedsBirth(r.needs)).catch(() => setNeedsBirth(false));
  }, [ready, isStaff, needsBirthFn]);

  useEffect(() => {
    if (!ready || !isStaff) return;
    setAal2(true); // two-step code turned off for now
  }, [ready, isStaff, navigate]);

  // End the staff session after 30 minutes with no activity
  useEffect(() => {
    if (!aal2) return;
    let t: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(t);
      t = setTimeout(async () => {
        await signOut();
        navigate({ to: "/admin/login", replace: true });
      }, ADMIN_IDLE_MS);
    };
    const evs = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    evs.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(t);
      evs.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [aal2, signOut, navigate]);

  if (!ready) return null;
  if (!isStaff) {
    return (
      <section className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-3xl font-bold">Staff only</h1>
        <Link to="/admin/login" className="mt-6 flex min-h-12 items-center justify-center rounded-2xl bg-primary font-semibold text-primary-foreground">Staff login</Link>
      </section>
    );
  }
  if (!aal2 || needsBirth === null) return null;
  if (needsBirth) {
    return (
      <section className="mx-auto max-w-md px-4 py-12">
        <h1 className="text-3xl font-bold">One more step</h1>
        <StaffBirthForm onDone={() => setNeedsBirth(false)} />
      </section>
    );
  }
  return <Dashboard />;
}

function Dashboard() {
  const fetchDash = useServerFn(getAdminDashboard);
  const [dash, setDash] = useState<Dash | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setDash(await fetchDash());
    } catch {
      setErr("Couldn't load the dashboard. Sign in again.");
    }
  }, [fetchDash]);
  useEffect(() => {
    void load();
    const changed = () => void load();
    window.addEventListener("admin-member-changed", changed);
    return () => window.removeEventListener("admin-member-changed", changed);
  }, [load]);

  if (err) return <p className="mx-auto max-w-4xl px-4 py-10 text-destructive">{err}</p>;
  if (!dash) return <p className="mx-auto max-w-4xl px-4 py-10 text-muted-foreground">Loading...</p>;
  const name = (id: string | null) => dash.members.find((m: any) => m.id === id)?.username ?? "Member";

  return (
    <section className="mx-auto max-w-4xl space-y-10 px-4 py-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Admin</h1>
        <span className="relative flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-4" aria-label={`${dash.openCount} open items`}>
          <Bell className="h-5 w-5 text-primary" aria-hidden />
          <span className="font-semibold">{dash.openCount}</span>
          <span className="text-sm text-muted-foreground">open</span>
        </span>
      </div>

      {dash.isOwner && <MaintenanceSwitch />}
      {dash.isOwner && <IdCheckSwitch />}
      <AlertBanner onNew={load} />
      <StatsSection spots={dash.spots} visits={dash.visits} />
      <SupportSection tickets={dash.tickets} name={name} onDone={load} />
      <ReportsSection />
      <GuestSupportSection />
      <ApprovalsSection />
      {dash.isOwner && <DisputesSection disputes={dash.disputes} name={name} onDone={load} />}
      <FlagsSection flags={dash.flags} name={name} canBan onDone={load} />
      <MonitorSection />
      <TeamSection />
      <MembersSection />
    </section>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

function Bar({ used, total }: { used: number; total: number }) {
  const pct = total ? Math.min(100, Math.round((used / total) * 100)) : 0;
  return (
    <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
      <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
    </div>
  );
}

function StatsSection({ spots, visits }: { spots: Dash["spots"]; visits: Dash["visits"] }) {
  const all = spots.free_total + spots.paid_total;
  const taken = spots.free_used + spots.paid_used_or_held;
  return (
    <div className="space-y-4">
      <H2>Founding members</H2>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Free spots</p>
          <p className="mt-1 text-2xl font-bold">{spots.free_used} / {spots.free_total}</p>
          <Bar used={spots.free_used} total={spots.free_total} />
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">$4.99 spots (incl. trials)</p>
          <p className="mt-1 text-2xl font-bold">{spots.paid_used_or_held} / {spots.paid_total}</p>
          <Bar used={spots.paid_used_or_held} total={spots.paid_total} />
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">All founding spots</p>
          <p className="mt-1 text-2xl font-bold">{taken} / {all}</p>
          <Bar used={taken} total={all} />
        </div>
      </div>
      <H2>Visitors (not signed in)</H2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Today" value={String(visits.today)} />
        <Stat label="Last 7 days" value={String(visits.week)} />
        <Stat label="Last 30 days" value={String(visits.month)} />
        <Stat label="All time" value={String(visits.all)} sub="Each visitor counted once a day" />
      </div>
    </div>
  );
}

function H2({ children, count }: { children: string; count?: number }) {
  return (
    <h2 className="flex items-center gap-3 text-xl font-bold">
      {children}
      {count != null && <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-sm text-secondary-foreground">{count}</span>}
    </h2>
  );
}

function SupportSection({ tickets, name, onDone }: { tickets: Dash["tickets"]; name: (id: string) => string; onDone: () => void }) {
  const sorted = [...tickets].sort((a: any, b: any) => {
    const s = (a.status === "solved" ? 1 : 0) - (b.status === "solved" ? 1 : 0);
    return s || TOPIC_ORDER.indexOf(a.topic) - TOPIC_ORDER.indexOf(b.topic);
  });
  void SUPPORT_TOPICS;
  return (
    <div>
      <H2 count={tickets.filter((t: any) => t.status !== "solved").length}>Support messages</H2>
      {sorted.length === 0 ? <Empty>No tickets yet.</Empty> : (
        <ul className="mt-4 space-y-3">{sorted.map((t: any) => <TicketCard key={t.id} t={t} who={name(t.member_id)} onDone={onDone} />)}</ul>
      )}
    </div>
  );
}

function TicketCard({ t, who, onDone }: { t: any; who: string; onDone: () => void }) {
  const reply = useServerFn(replyToTicket);
  const status = useServerFn(setTicketStatus);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <button className="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 text-left" onClick={() => setOpen(!open)}>
        <span className="font-semibold">#{t.ticket_number} · {t.topic} · {who}</span>
        <span className={t.topic === "Safety" && t.status !== "solved" ? "rounded-full bg-destructive/20 px-2.5 py-0.5 text-xs text-destructive" : "rounded-full bg-surface-2 px-2.5 py-0.5 text-xs text-secondary-foreground"}>{STATUS_LABEL[t.status]}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <p className="whitespace-pre-wrap text-sm text-secondary-foreground">{t.message}</p>
          {t.replies.map((r: any) => (
            <p key={r.id} className={r.from_staff ? "rounded-xl bg-surface-2 p-3 text-sm" : "rounded-xl border border-border p-3 text-sm"}>
              <span className="font-semibold">{r.from_staff ? "Apex Chat Date support" : who}: </span>{r.message}
            </p>
          ))}
          <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} maxLength={2000} placeholder="Write a reply" className="w-full rounded-xl border border-border bg-surface-2 p-3 text-foreground" />
          <div className="grid grid-cols-2 gap-3">
            <GhostButton disabled={busy || t.status === "solved"} onClick={async () => { setBusy(true); await status({ data: { ticketId: t.id, status: "solved" } }); setBusy(false); onDone(); }}>Mark solved</GhostButton>
            <PrimaryButton disabled={busy || !msg.trim()} onClick={async () => { setBusy(true); await reply({ data: { ticketId: t.id, message: msg } }); setMsg(""); setBusy(false); onDone(); }}>Reply</PrimaryButton>
          </div>
        </div>
      )}
    </li>
  );
}

function DisputesSection({ disputes, name, onDone }: { disputes: any[]; name: (id: string) => string; onDone: () => void }) {
  return (
    <div>
      <H2 count={disputes.length}>Payment disputes · Owner only</H2>
      {disputes.length === 0 ? <Empty>No open disputes.</Empty> : (
        <ul className="mt-4 space-y-3">{disputes.map((d) => <DisputeCard key={d.id} d={d} who={name(d.member_id)} onDone={onDone} />)}</ul>
      )}
    </div>
  );
}

function DisputeCard({ d, who, onDone }: { d: any; who: string; onDone: () => void }) {
  const act = useServerFn(actOnDispute);
  const [evidence, setEvidence] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function run(action: "evidence" | "restore" | "ban") {
    if (action === "ban" && !confirm(`Ban ${who}?`)) return;
    setBusy(true);
    const r = await act({ data: { disputeId: d.id, action, evidence } });
    setBusy(false);
    if (!r.ok) return setMsg(r.message);
    onDone();
  }
  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <p className="font-semibold">{who} · ${((d.amount_cents ?? 0) / 100).toFixed(2)}</p>
      <p className="text-sm text-muted-foreground">Reason: {d.reason ?? "not given"} · {new Date(d.created_at).toLocaleDateString()} · Account locked</p>
      <textarea value={evidence} onChange={(e) => setEvidence(e.target.value)} rows={3} placeholder="Evidence for the bank, like sign-up date, trial terms accepted and usage" className="mt-3 w-full rounded-xl border border-border bg-surface-2 p-3 text-foreground" />
      {msg && <p className="mt-2 text-sm text-destructive">{msg}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <PrimaryButton disabled={busy} onClick={() => run("evidence")}>Send evidence</PrimaryButton>
        <GhostButton disabled={busy} onClick={() => run("restore")}>Restore</GhostButton>
        <GhostButton disabled={busy} onClick={() => run("ban")}>Ban</GhostButton>
      </div>
    </li>
  );
}

function FlagsSection({ flags, name, canBan, onDone }: { flags: any[]; name: (id: string) => string; canBan: boolean; onDone: () => void }) {
  const act = useServerFn(actOnFlag);
  const [busy, setBusy] = useState<string | null>(null);
  async function run(id: string, action: "clear" | "reverify" | "ban") {
    if (action === "ban" && !confirm("Ban this member?")) return;
    setBusy(id);
    await act({ data: { flagId: id, action } });
    setBusy(null);
    onDone();
  }
  return (
    <div id="flags">
      <H2 count={flags.length}>Flagged accounts</H2>
      {flags.length === 0 ? <Empty>No open flags.</Empty> : (
        <ul className="mt-4 space-y-3">
          {flags.map((f) => {
            const d = (f.details ?? {}) as any;
            return (
              <li key={f.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{f.member_id ? name(f.member_id) : "Unknown"} · {d.reason ?? f.type}</p>
                  <span className={f.risk === "high" ? "rounded-full bg-destructive/20 px-2.5 py-0.5 text-xs text-destructive" : f.risk === "medium" ? "rounded-full bg-primary/15 px-2.5 py-0.5 text-xs text-primary" : "rounded-full bg-surface-2 px-2.5 py-0.5 text-xs text-secondary-foreground"}>{f.risk} risk</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {d.gps_state && <>GPS: {d.gps_state} </>}{d.ip_state && <>· Internet: {d.ip_state} </>}{d.miles_moved && <>· Moved {d.miles_moved} miles </>}· {new Date(f.created_at).toLocaleString()}
                  {d.alert_only && " · Account still active"}
                </p>
                <FlagContext flagId={f.id} hasMessage={!!(d.message_id || d.chat_message_id)} />
                <div className={canBan ? "mt-3 grid grid-cols-3 gap-3" : "mt-3 grid grid-cols-2 gap-3"}>
                  <GhostButton disabled={busy === f.id} onClick={() => run(f.id, "reverify")}>Re-verify</GhostButton>
                  <GhostButton disabled={busy === f.id} onClick={() => run(f.id, "clear")}>Clear</GhostButton>
                  {canBan && <GhostButton disabled={busy === f.id} onClick={() => run(f.id, "ban")}>Ban</GhostButton>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-4 rounded-2xl border border-dashed border-border-strong bg-card p-4">
        <p className="font-semibold">What triggers a flag</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-secondary-foreground">{TRIGGERS.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>
    </div>
  );
}

function Empty({ children }: { children: string }) {
  return <p className="mt-4 rounded-2xl border border-border bg-card p-5 text-muted-foreground">{children}</p>;
}

function ApprovalsSection() {
  const [rows, setRows] = useState<Pending[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("verifications")
      .select("id, member_id, created_at, type, id_photo_path, selfie_path")
      .eq("status", "pending")
      .order("created_at");
    const list = (data ?? []) as Pending[];
    if (list.length) {
      const { data: m } = await supabase.from("members").select("id, username").in("id", list.map((r) => r.member_id));
      const names = new Map((m ?? []).map((x) => [x.id, x.username]));
      list.forEach((r) => (r.username = names.get(r.member_id)));
    }
    setRows(list);
    setLoading(false);
  }, []);
  useEffect(() => void load(), [load]);

  return (
    <div>
      <H2 count={rows.length}>Waiting for approval</H2>
      {loading ? <p className="mt-4 text-muted-foreground">Loading...</p> : rows.length === 0 ? <Empty>Nobody is waiting. Nice.</Empty> : (
        <ul className="mt-4 space-y-4">{rows.map((r) => <ReviewCard key={r.id} row={r} onDone={load} />)}</ul>
      )}
    </div>
  );
}

function ReviewCard({ row, onDone }: { row: Pending; onDone: () => void }) {
  const [urls, setUrls] = useState<{ id: string | undefined; selfie: string | undefined } | null>(null);
  const [busy, setBusy] = useState(false);
  const [birth, setBirth] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function unlock() {
    setError(null);
    // every ID unlock is logged
    const { error: logErr } = await supabase.rpc("log_staff_action", {
      _action: "id_unlock",
      _target_member: row.member_id,
      _details: { verification_id: row.id },
    });
    if (logErr) return setError("Couldn't log the unlock, so the ID stays locked.");
    const sign = async (p: string | null) =>
      p ? (await supabase.storage.from("verification-docs").createSignedUrl(p, 120)).data?.signedUrl : undefined;
    setUrls({ id: await sign(row.id_photo_path), selfie: await sign(row.selfie_path) });
  }

  async function decide(status: "approved" | "rejected") {
    setBusy(true);
    setError(null);
    if (status === "approved" && !birth) {
      setBusy(false);
      return setError("Enter the birth date from the ID first.");
    }
    const { error } = await supabase
      .from("verifications")
      .update(status === "approved" ? { status, birth_date: birth } : { status })
      .eq("id", row.id);
    setBusy(false);
    if (error) return setError(error.message);
    onDone();
  }

  return (
    <li className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{row.username ?? "Member"}</p>
        <p className="text-sm text-muted-foreground">
          {row.type === "re_verify" ? "Re-verify" : "Sign up"} · {new Date(row.created_at).toLocaleString()}
        </p>
      </div>
      {urls ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {urls.id && <img src={urls.id} alt="ID" className="w-full rounded-xl object-contain" />}
          {urls.selfie && <img src={urls.selfie} alt="Selfie" className="w-full rounded-xl object-contain" />}
        </div>
      ) : (
        <GhostButton className="mt-4" onClick={unlock}>Unlock ID and selfie (logged)</GhostButton>
      )}
      <label className="mt-4 block text-sm text-secondary-foreground">
        Birth date on ID
        <input type="date" value={birth} onChange={(e) => setBirth(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-border bg-surface-2 px-4 text-foreground" />
      </label>
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <GhostButton disabled={busy} onClick={() => { if (window.confirm("Reject and ban this account? They will lose access right away.")) void decide("rejected"); }}>Reject and ban</GhostButton>
        <PrimaryButton disabled={busy} onClick={() => decide("approved")}>Approve</PrimaryButton>
      </div>
    </li>
  );
}

function chime() {
  try {
    const ctx = new AudioContext();
    [880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.start(t); o.stop(t + 0.32);
    });
  } catch { /* no audio */ }
}

type Alert = { id: string; at: string; risk: string; text: string };

function AlertBanner({ onNew }: { onNew: () => void }) {
  const pulse = useServerFn(getAlertPulse);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [sound, setSound] = useState(true);
  const since = useRef(new Date().toISOString());
  const soundRef = useRef(sound);
  soundRef.current = sound;
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const { alerts: fresh } = await pulse({ data: { since: since.current } });
        if (!fresh.length) return;
        since.current = fresh[0]!.at;
        setAlerts((a) => [...fresh, ...a].slice(0, 5));
        if (soundRef.current) chime();
        onNew();
      } catch { /* retry next tick */ }
    }, 15000);
    return () => clearInterval(id);
  }, [pulse, onNew]);
  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <GhostButton className="w-auto px-4" onClick={() => setSound((v) => !v)} aria-label={sound ? "Turn alert sound off" : "Turn alert sound on"}>
          {sound ? <Volume2 className="mr-2 h-4 w-4" /> : <VolumeX className="mr-2 h-4 w-4" />}Alert sound {sound ? "on" : "off"}
        </GhostButton>
      </div>
      {alerts.map((a) => (
        <div key={a.id} role="alert" className={a.risk === "high" ? "flex items-center gap-3 rounded-xl border border-destructive bg-destructive/15 p-3" : "flex items-center gap-3 rounded-xl border border-primary bg-primary/10 p-3"}>
          <Bell className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          <a href="#flags" className="flex-1 text-sm font-semibold">{a.text} <span className="font-normal text-muted-foreground">· {new Date(a.at).toLocaleTimeString()}</span></a>
          <button className="flex h-11 w-11 items-center justify-center" aria-label="Dismiss alert" onClick={() => setAlerts((l) => l.filter((x) => x.id !== a.id))}><X className="h-4 w-4" /></button>
        </div>
      ))}
    </div>
  );
}

type FlagCtx = Awaited<ReturnType<typeof getFlagContext>>;

function MsgLine({ m }: { m: { username: string; body: string; status: string; created_at: string; audio_seconds?: number | null; flagged?: boolean } }) {
  return (
    <div className={m.flagged ? "rounded-lg border border-destructive bg-destructive/10 p-2" : m.status === "held" ? "rounded-lg bg-primary/10 p-2" : "p-2"}>
      <p className="text-xs text-muted-foreground">{m.username} · {new Date(m.created_at).toLocaleString()}{m.status !== "posted" && <> · <span className="font-semibold text-primary">{m.status}</span></>}</p>
      <p className="text-sm">{m.body || (m.audio_seconds ? "" : "(empty)")}{m.audio_seconds ? <span className="text-muted-foreground"> [Voice note, {m.audio_seconds}s]</span> : null}</p>
    </div>
  );
}

function FlagContext({ flagId, hasMessage }: { flagId: string; hasMessage: boolean }) {
  const get = useServerFn(getFlagContext);
  const [ctx, setCtx] = useState<FlagCtx | null>(null);
  const [open, setOpen] = useState(false);
  if (!hasMessage) return null;
  return (
    <div className="mt-3">
      <GhostButton onClick={async () => { setOpen(!open); if (!ctx) setCtx(await get({ data: { flagId } })); }}>{open ? "Hide conversation" : "Show conversation"}</GhostButton>
      {open && (ctx ? (
        ctx.messages.length ? <ul className="mt-2 space-y-1 rounded-xl border border-border bg-surface-2 p-2">{ctx.messages.map((m) => <li key={m.id}><MsgLine m={m} /></li>)}</ul>
          : <p className="mt-2 text-sm text-muted-foreground">Message no longer available.</p>
      ) : <p className="mt-2 text-sm text-muted-foreground">Loading...</p>)}
    </div>
  );
}

type Mon = Awaited<ReturnType<typeof getRoomMonitor>>;

function MonitorSection() {
  const get = useServerFn(getRoomMonitor);
  const setStatus = useServerFn(staffSetMessageStatus);
  const [mon, setMon] = useState<Mon | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { const r = await get({ data: { roomId } }); setMon(r); } catch { /* ignore */ }
  }, [get, roomId]);
  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 10000);
    return () => clearInterval(id);
  }, [load]);
  return (
    <div id="monitor">
      <H2 count={mon?.rooms.reduce((n, r: any) => n + r.held, 0) ?? 0}>Live room monitor</H2>
      <p className="mt-1 text-sm text-muted-foreground">Read any room without joining. Updates every 10 seconds. Held messages were stopped by the scam shield.</p>
      {!mon ? <Empty>Loading...</Empty> : (
        <>
          <select className="mt-4 min-h-11 w-full rounded-xl border border-border bg-card px-3" value={mon.roomId ?? ""} onChange={(e) => setRoomId(e.target.value)} aria-label="Pick a room">
            {mon.rooms.map((r: any) => (
              <option key={r.id} value={r.id}>{r.name}{r.city ? ` (${r.city}, ${r.state} ${r.age_group ?? ""})` : ""} · {r.count} this week{r.held ? ` · ${r.held} held` : ""}</option>
            ))}
          </select>
          {mon.messages.length === 0 ? <Empty>No messages in this room yet.</Empty> : (
            <ul className="mt-3 max-h-[480px] space-y-1 overflow-y-auto rounded-2xl border border-border bg-card p-2">
              {mon.messages.map((m: any) => (
                <li key={m.id} className="flex items-start gap-2">
                  <div className="flex-1"><MsgLine m={m} /></div>
                  <GhostButton className="w-auto px-4" onClick={async () => { await setStatus({ data: { messageId: m.id, status: m.status === "hidden" ? "posted" : "hidden" } }); void load(); }}>
                    {m.status === "hidden" ? "Restore" : "Hide"}
                  </GhostButton>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

type Team = Awaited<ReturnType<typeof listStaffTeam>>;
const ROLE_LABEL: Record<string, string> = { owner: "Owner", admin: "Admin", moderator: "Moderator" };

function TeamSection() {
  const fetchTeam = useServerFn(listStaffTeam);
  const saveRole = useServerFn(setStaffRole);
  const [t, setT] = useState<Team | null>(null);
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<"admin" | "moderator">("moderator");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<any>(null);
  const load = useCallback(async () => setT(await fetchTeam()), [fetchTeam]);
  useEffect(() => void load(), [load]);
  const act = async (u: string, r: "admin" | "moderator" | "remove") => {
    setBusy(true);
    const res = await saveRole({ data: { username: u, role: r } });
    setMsg(res.message);
    setBusy(false);
    if (res.ok) { setUsername(""); void load(); }
  };
  return (
    <div className="space-y-4">
      <H2>Your team</H2>
      {!t ? <p className="text-muted-foreground">Loading...</p> : (
        <ul className="space-y-2">
          {t.team.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
              <button type="button" disabled={!m.profile} onClick={() => setSel(m.profile)} className="min-h-11 flex-1 text-left">
                <p className="font-semibold">{m.username}{m.userId === t.me ? " (you)" : ""}</p>
                <p className="text-sm text-muted-foreground">{ROLE_LABEL[m.role] ?? m.role}{m.lastActive ? ` · last active ${new Date(m.lastActive).toLocaleDateString()}` : ""}</p>
                {m.profile && <p className="text-xs text-primary">Tap for full info</p>}
              </button>
              {t.isOwner && m.role !== "owner" && (
                <div className="flex gap-2">
                  <GhostButton disabled={busy} onClick={() => act(m.username, m.role === "admin" ? "moderator" : "admin")}>
                    Make {m.role === "admin" ? "moderator" : "admin"}
                  </GhostButton>
                  <GhostButton disabled={busy} onClick={() => confirm(`Remove ${m.username} from staff?`) && act(m.username, "remove")}>Remove</GhostButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {t?.isOwner && (
        <form className="flex flex-wrap gap-2 rounded-xl border border-border bg-card p-4" onSubmit={(e) => { e.preventDefault(); if (username) void act(username, role); }}>
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Member username" aria-label="Member username" className="min-h-11 flex-1 rounded-xl border border-border bg-background px-3" />
          <select value={role} onChange={(e) => setRole(e.target.value as "admin" | "moderator")} aria-label="Role" className="min-h-11 rounded-xl border border-border bg-background px-3">
            <option value="moderator">Moderator</option>
            <option value="admin">Admin</option>
          </select>
          <PrimaryButton type="submit" disabled={busy || !username}>Add to team</PrimaryButton>
        </form>
      )}
      {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
      {sel && <AdminProfileSheet m={sel} onClose={() => setSel(null)} me={t?.me} />}
    </div>
  );
}

type MemberDir = Awaited<ReturnType<typeof listMembersAdmin>>;
const MEMBER_STATUS: Record<string, string> = { active: "Active", on_hold: "On hold", locked: "Locked", banned: "Banned", paused: "Paused" };

function MembersSection() {
  const fetchMembers = useServerFn(listMembersAdmin);
  const { session } = useAuth();
  const meId = session?.user?.id;
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [d, setD] = useState<MemberDir | null>(null);
  const [sel, setSel] = useState<any>(null);
  const loadMembers = useCallback(() => fetchMembers({ data: { q, status } }).then(setD), [q, status, fetchMembers]);
  useEffect(() => {
    const id = setTimeout(() => { void loadMembers(); }, 300);
    const changed = () => void loadMembers();
    window.addEventListener("admin-member-changed", changed);
    return () => { clearTimeout(id); window.removeEventListener("admin-member-changed", changed); };
  }, [loadMembers]);
  return (
    <div className="space-y-4">
      <H2>Members</H2>
      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search username" aria-label="Search members" className="min-h-11 flex-1 rounded-xl border border-border bg-background px-3" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className="min-h-11 rounded-xl border border-border bg-background px-3">
          <option value="all">All</option>
          {Object.entries(MEMBER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {!d ? <p className="text-muted-foreground">Loading...</p> : (
        <>
          <p className="text-sm text-muted-foreground">{d.total} member{d.total === 1 ? "" : "s"}{d.total > 100 ? " (showing newest 100)" : ""}</p>
          <ul className="space-y-2">
            {d.members.map((m: any) => (
              <li key={m.id}>
                <button type="button" onClick={() => setSel(m)} className="block w-full rounded-xl border border-border bg-card p-4 text-left hover:border-primary">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{m.username}</p>
                  <span className="text-sm text-muted-foreground">{MEMBER_STATUS[m.status] ?? m.status}</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {[m.city && m.state ? `${m.city}, ${m.state}` : m.state, m.age != null ? `Age ${m.age}` : null, m.verified ? "Verified" : "Not verified yet", m.founding_badge ? "Founding" : null].filter(Boolean).join(" · ")}
                </p>
                <p className="text-xs text-muted-foreground">Joined {new Date(m.created_at).toLocaleDateString()} · last active {new Date(m.last_active).toLocaleDateString()}</p>
                </button>
              </li>
            ))}
            {d.members.length === 0 && <p className="text-muted-foreground">No members match.</p>}
          </ul>
        </>
      )}
      {sel && <AdminProfileSheet m={sel} onClose={() => setSel(null)} me={meId} />}
    </div>
  );
}

function ReportsSection() {
  const list = useServerFn(listReports);
  const resolve = useServerFn(resolveReport);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listReports>>>([]);
  const [showDone, setShowDone] = useState(false);
  const [sel, setSel] = useState<any>(null);
  const load = () => { list().then(setRows).catch(() => {}); };
  useEffect(load, []);
  const open = rows.filter((r) => !r.resolved);
  const shown = showDone ? rows : open;
  return (
    <div>
      <H2 count={open.length}>Reports</H2>
      <GhostButton onClick={() => setShowDone((v) => !v)}>{showDone ? "Show open only" : "Show handled too"}</GhostButton>
      {shown.length === 0 ? <Empty>{showDone ? "No reports yet." : "No open reports."}</Empty> : (
        <ul className="mt-4 space-y-3">
          {shown.map((r) => (
            <li key={r.id} className="rounded-2xl border border-border bg-card p-4">
              <p className="font-semibold"><button type="button" onClick={() => setSel({ id: r.reported_id, username: r.reported })} className="min-h-11 text-primary underline">{r.reported}</button> was reported for {r.reason}</p>
              <p className="text-sm text-muted-foreground">By <button type="button" onClick={() => setSel({ id: r.reporter_id, username: r.reporter })} className="min-h-11 font-semibold text-primary underline">{r.reporter}</button> · {r.place} · {new Date(r.created_at).toLocaleString()}</p>
              <div className="mt-2 space-y-1">
                <p className="text-sm"><span className="font-semibold text-secondary-foreground">Reporter's notes: </span>{r.notes ? <span className="whitespace-pre-wrap">{r.notes}</span> : <span className="text-muted-foreground">None</span>}</p>
                <p className="text-sm"><span className="font-semibold text-secondary-foreground">Outcome they want: </span>{r.desired_outcome ?? <span className="text-muted-foreground">Let staff decide</span>}</p>
                {r.message_ids?.length > 0 && <p className="text-sm text-muted-foreground">{r.message_ids.length} message(s) reported, highlighted below</p>}
              </div>
              <ReportChat id={r.id} />
              <ReportActions r={r} onDone={load} />
              <GhostButton onClick={async () => { await resolve({ data: { id: r.id, resolved: !r.resolved } }); load(); }}>{r.resolved ? "Reopen" : "Mark handled"}</GhostButton>
            </li>
          ))}
        </ul>
      )}
      {sel && <AdminProfileSheet m={sel} onClose={() => setSel(null)} />}
    </div>
  );
}

function ReportActions({ r, onDone }: { r: { id: string; reporter_id: string; reported_id: string; reported: string; reporter: string; reported_status: string }; onDone: () => void }) {
  const act = useServerFn(actOnReport);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function run(action: "ban" | "suspend" | "restore", confirmText: string) {
    if (!window.confirm(confirmText)) return;
    setBusy(true); setMsg(null);
    try { const res: any = await act({ data: { reportId: r.id, action } }); if (!res.ok) setMsg(res.message); else onDone(); }
    catch { setMsg("Couldn't do that. Try again."); }
    setBusy(false);
  }
  const st = r.reported_status;
  return (
    <div className="mt-3 rounded-xl border border-border bg-surface-2 p-3">
      <p className="text-sm"><span className="font-semibold text-secondary-foreground">{r.reported}'s account: </span>{st === "locked" ? "Suspended" : st === "banned" ? "Banned" : st === "active" ? "Active" : st}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {st !== "banned" && <button disabled={busy} onClick={() => run("ban", `Ban ${r.reported}? They lose access and can't sign up again with the same email, phone or ID.`)} className="min-h-11 rounded-xl bg-destructive px-3 font-semibold text-destructive-foreground disabled:opacity-50">Ban member</button>}
        {st !== "locked" && st !== "banned" && <button disabled={busy} onClick={() => run("suspend", `Suspend ${r.reported}? They are locked out until you restore them.`)} className="min-h-11 rounded-xl border border-destructive px-3 font-semibold text-destructive disabled:opacity-50">Suspend account</button>}
        {(st === "locked" || st === "banned") && <button disabled={busy} onClick={() => run("restore", `Restore ${r.reported}'s account?`)} className="min-h-11 rounded-xl border border-border px-3 font-semibold disabled:opacity-50">Restore account</button>}
      </div>
      {msg && <p className="mt-2 text-sm text-destructive">{msg}</p>}
      <div className="grid grid-cols-2 gap-2">
        <ReportMessageButton id={r.reported_id} label={`Message ${r.reported}`} />
        <ReportMessageButton id={r.reporter_id} label={`Message ${r.reporter}`} />
      </div>
    </div>
  );
}

function ReportMessageButton({ id, label }: { id: string; label: string }) {
  const open = useServerFn(openDirectChat);
  const navigate = useNavigate();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="mt-2">
      <button onClick={async () => {
        setErr(null);
        try { const res: any = await open({ data: { toId: id } }); if (res?.chatId) navigate({ to: "/messages/$chatId", params: { chatId: res.chatId } }); else setErr(res?.message ?? "Couldn't open chat."); }
        catch { setErr("Couldn't open chat."); }
      }} className="min-h-11 w-full truncate rounded-xl border border-primary px-3 font-semibold text-primary">{label}</button>
      {err && <p className="mt-1 text-xs text-destructive">{err}</p>}
    </div>
  );
}

function ReportChat({ id }: { id: string }) {
  const get = useServerFn(getReportChat);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Awaited<ReturnType<typeof getReportChat>> | null>(null);
  const [err, setErr] = useState(false);
  async function toggle() {
    if (!open && !data) { try { setData(await get({ data: { id } })); } catch { setErr(true); } }
    setOpen((v) => !v);
  }
  return (
    <div className="mt-2">
      <GhostButton onClick={toggle}>{open ? "Hide chat" : "View full chat"}</GhostButton>
      {open && (err ? <p className="mt-2 text-sm text-destructive">Couldn't load the chat.</p> : !data ? <p className="mt-2 text-sm text-muted-foreground">Loading...</p> : (
        <div className="mt-2 rounded-xl border border-border bg-surface-2 p-3">
          <p className="mb-2 text-sm font-semibold text-secondary-foreground">{data.title}</p>
          {data.lines.length === 0 ? <p className="text-sm text-muted-foreground">No messages.</p> : (
            <ul className="max-h-96 space-y-2 overflow-y-auto">
              {data.lines.map((l) => (
                <li key={l.id} className={cn("rounded-lg p-2 text-sm", l.reported ? "border border-destructive bg-destructive/15" : "bg-card")}>
                  <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">{l.sender}</span> · {new Date(l.created_at).toLocaleString()}{l.status !== "posted" ? ` · ${l.status}` : ""}{l.reported ? " · REPORTED" : ""}</p>
                  <p className="whitespace-pre-wrap">{l.kind === "photo" ? "[Photo] " : l.kind === "voice" ? "[Voice note] " : ""}{l.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

function GuestSupportSection() {
  const list = useServerFn(listGuestTickets);
  const solve = useServerFn(solveGuestTicket);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listGuestTickets>>>([]);
  const load = () => { list().then(setRows).catch(() => {}); };
  useEffect(load, []);
  const open = rows.filter((r) => r.status !== "solved");
  return (
    <div>
      <H2 count={open.length}>Guest &amp; locked-out messages</H2>
      <p className="mt-1 text-sm text-muted-foreground">Reply by email within 24 hours, then mark solved.</p>
      {rows.length === 0 ? <Empty>No guest messages yet.</Empty> : (
        <ul className="mt-4 space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-2xl border border-border bg-card p-4">
              <p className="font-semibold">{r.topic} · {r.username || "no username"} · {new Date(r.created_at).toLocaleString()}</p>
              <a href={`mailto:${r.email}?subject=${encodeURIComponent("Apex Chat Date support: " + r.topic)}`} className="inline-flex min-h-11 items-center text-primary underline">{r.email}</a>
              <p className="whitespace-pre-wrap text-secondary-foreground">{r.message}</p>
              {r.status !== "solved" ? (
                <GhostButton onClick={async () => { await solve({ data: { id: r.id } }); load(); }}>Mark solved</GhostButton>
              ) : <p className="mt-2 text-sm text-success">Solved</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const label = (v: string | null | undefined) => (v ? v.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : null);

function AdminMessageButton({ id }: { id: string }) {
  const open = useServerFn(openDirectChat);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="mt-4">
      <PrimaryButton disabled={busy} onClick={async () => {
        setBusy(true); setErr(null);
        try { const r: any = await open({ data: { toId: id } }); if (r?.chatId) navigate({ to: "/messages/$chatId", params: { chatId: r.chatId } }); else setErr(r?.message ?? "Couldn't open chat."); }
        catch { setErr("Couldn't open chat."); }
        setBusy(false);
      }}>Message</PrimaryButton>
      {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
    </div>
  );
}

function AdminProfileSheet({ m: base, onClose, me }: { m: any; onClose: () => void; me?: string | undefined }) {
  const getFull = useServerFn(getMemberAdmin);
  const { refresh, user } = useAuth();
  const [full, setFull] = useState<any>(null);
  const [big, setBig] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const reload = useCallback(async () => { setFull(await getFull({ data: { id: base.id } })); }, [base.id, getFull]);
  useEffect(() => { setFull(null); setLoadError(null); void reload().catch(() => setLoadError("Couldn't load this profile. Close it and try again.")); }, [reload]);
  async function accountChanged() {
    await reload();
    if (base.id === user?.id) await refresh();
    window.dispatchEvent(new Event("admin-member-changed"));
  }
  const m = { ...base, ...(full ?? {}) };
  const photos: string[] = full?.photos ?? [];
  const rows: [string, string | null][] = [
    ["First name", m.first_name ?? "Not given"],
    ["Last name", m.last_name ?? "Not given"],
    ["Email", m.email ?? "Not given"],
    ["Phone", m.phone ?? "Not given"],
    ["Birth date", m.birth_date ?? "Not given"],
    ["Status", MEMBER_STATUS[m.status] ?? m.status],
    ["Verified", m.verified ? "Yes" : "Not yet"],
    ["Location", m.city && m.state ? `${m.city}, ${m.state}` : m.state ?? null],
    ["Location visibility", full ? full.location_hidden ? "Hidden from members; visible to staff" : "Shared with members" : null],
    ["Age", m.age != null ? String(m.age) : "Not given"],
    ["Gender", label(m.gender)],
    ["Looking to meet", label(m.looking_to_meet)],
    ["Body type", label(m.body_type)],
    ["Here for", label(m.here_for)],
    ["Founding member", m.founding_badge ? "Yes" : null],
    ["Joined", m.created_at ? new Date(m.created_at).toLocaleDateString() : null],
    ["Last active", m.last_active ? new Date(m.last_active).toLocaleString() : null],
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/80 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-label={`${m.username} profile`} className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-border bg-card p-5 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-2xl font-bold">{m.username}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-xl border border-border"><X className="h-5 w-5" /></button>
        </div>
        {loadError ? <p role="alert" className="mt-3 text-sm text-destructive">{loadError}</p> : full === null ? <p className="mt-3 text-sm text-muted-foreground">Loading photos...</p> : photos.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No photos yet.</p> : (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {photos.map((u, i) => (
              <button key={u} type="button" onClick={() => setBig(u)} className="relative aspect-[4/5] overflow-hidden rounded-xl border border-border" aria-label={`Open photo ${i + 1}`}>
                <img src={u} alt="" className="h-full w-full object-cover object-top" />
                {i === 0 && full?.photo_url && <span className="absolute bottom-1 left-1 rounded-full bg-background/80 px-2 text-xs">Profile</span>}
              </button>
            ))}
          </div>
        )}
        {big && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background/95 p-4" onClick={() => setBig(null)}>
            <img src={big} alt="" className="max-h-full max-w-full rounded-xl object-contain" />
          </div>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {rows.filter(([, v]) => v).map(([k, v]) => (<div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="break-words font-medium">{v}</dd></div>))}
        </dl>
        {full && (
          <div className="mt-4 border-t border-border pt-4 text-sm">
            <h4 className="font-semibold">Signup connection</h4>
            {full.signupNetwork?.ip_address ? (
              <div className="mt-1 flex flex-wrap items-center gap-x-3">
                <a href={`https://whatismyipaddress.com/ip/${encodeURIComponent(full.signupNetwork.ip_address)}`} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center break-all text-primary underline">{full.signupNetwork.ip_address}</a>
                <span className="text-secondary-foreground">{[full.signupNetwork.city, full.signupNetwork.region, full.signupNetwork.country].filter(Boolean).join(", ") || "Location unavailable"}</span>
              </div>
            ) : <p className="mt-2 text-muted-foreground">Signup IP not recorded.</p>}
            <p className="mt-1 text-xs text-muted-foreground">Approximate internet location, not GPS.</p>
            <h4 className="mt-4 font-semibold">Next sign-in connection</h4>
            {full.signinNetwork?.ip_address ? (
              <>
                <div className="mt-1 flex flex-wrap items-center gap-x-3">
                  <a href={`https://whatismyipaddress.com/ip/${encodeURIComponent(full.signinNetwork.ip_address)}`} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="inline-flex min-h-11 items-center break-all text-primary underline">{full.signinNetwork.ip_address}</a>
                  <span className="text-secondary-foreground">{[full.signinNetwork.city, full.signinNetwork.region, full.signinNetwork.country].filter(Boolean).join(", ") || "Location unavailable"}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Captured {new Date(full.signinNetwork.recorded_at).toLocaleString()}. Approximate internet location, not GPS.</p>
              </>
            ) : <p className="mt-2 text-muted-foreground">Waiting for this member’s next sign-in.</p>}
          </div>
        )}
        {full?.canManageAccount && <MemberAccountControls key={m.id} member={m} onChanged={accountChanged} />}
        <h4 className="mt-5 font-semibold">About me</h4>
        <p className="mt-1 whitespace-pre-wrap text-secondary-foreground">{m.bio || "No bio added yet."}</p>
        <h4 className="mt-4 font-semibold">What I'm looking for</h4>
        <p className="mt-1 whitespace-pre-wrap text-secondary-foreground">{m.looking_for || "Not filled in yet."}</p>
        {m.id && m.id !== me && <AdminMessageButton id={m.id} />}
      </div>
    </div>
  );
}
