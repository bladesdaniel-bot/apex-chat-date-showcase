import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { afterFailure, isLocked, MIN_ADMIN_PASSWORD } from "@/lib/admin-lock";
import { checkMemberAction, memberActionPatch, memberActionSchema, validatePersonalApproval } from "@/lib/admin-member-policy";

type Ctx = { supabase: any; userId: string; claims: any };

async function staffRoles(ctx: Ctx) {
  // Two-step code is turned off for now; staff sign in with email + password.
  const [{ data: staff }, { data: owner }, { data: adminOrOwner }] = await Promise.all([
    ctx.supabase.rpc("is_staff", { _user_id: ctx.userId }),
    ctx.supabase.rpc("has_staff_role", { _user_id: ctx.userId, _role: "owner" }),
    ctx.supabase.rpc("is_admin_or_owner", { _user_id: ctx.userId }),
  ]);
  if (!staff) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return { isOwner: !!owner, isAdmin: !!adminOrOwner, db: supabaseAdmin };
}

async function audit(db: any, actor: string, action: string, member: string | null, details: Record<string, unknown> = {}) {
  await db.from("audit_log").insert({ actor_id: actor, action, target_member_id: member, details });
}

/** Password step of staff login. Counts failures server-side and locks after 5. */
export const adminSignIn = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string; password: string }) => ({ email: String(d.email).trim().toLowerCase().slice(0, 200), password: String(d.password).slice(0, 200) }))
  .handler(async ({ data }) => {
    if (data.password.length < MIN_ADMIN_PASSWORD) return { ok: false as const, message: `Staff passwords are at least ${MIN_ADMIN_PASSWORD} characters.` };
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const now = new Date();
    const { data: row } = await db.from("admin_login_attempts").select("*").eq("email", data.email).maybeSingle();
    if (isLocked(row?.locked_until, now)) return { ok: false as const, message: "Too many tries. This login is locked for 30 minutes." };

    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const pub = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      } },
    });
    const { data: auth, error } = await pub.auth.signInWithPassword({ email: data.email, password: data.password });
    let isStaff = false;
    if (auth?.user) {
      const { data: r } = await db.from("staff_roles").select("id").eq("user_id", auth.user.id).limit(1);
      isStaff = !!r?.length;
    }
    if (error || !auth?.session || !isStaff) {
      const next = afterFailure(row?.locked_until ? 0 : row?.failures ?? 0, now);
      await db.from("admin_login_attempts").upsert({ email: data.email, failures: next.failures, locked_until: next.lockedUntil, updated_at: now.toISOString() });
      await db.from("audit_log").insert({ actor_id: auth?.user?.id ?? null, action: next.lockedUntil ? "admin_login_locked" : "admin_login_failed", details: { email: data.email, tries: next.failures } });
      return { ok: false as const, message: next.lockedUntil ? "Too many tries. This login is locked for 30 minutes." : "That email and password don't match a staff account." };
    }
    await db.from("admin_login_attempts").upsert({ email: data.email, failures: 0, locked_until: null, updated_at: now.toISOString() });
    return { ok: true as const, access_token: auth.session.access_token, refresh_token: auth.session.refresh_token };
  });

export const recordAdminSignIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await staffRoles(context as Ctx);
    await audit(db, context.userId, "admin_sign_in", null, {});
    return { ok: true };
  });

export const getAdminDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db, isOwner, isAdmin } = await staffRoles(context as Ctx);
    const [{ data: tickets }, { data: flags }, disputesRes, pendingRes] = await Promise.all([
      db.from("support_tickets").select("id, ticket_number, member_id, topic, message, status, created_at").order("created_at", { ascending: false }).limit(100),
      db.from("flags").select("id, member_id, type, risk, details, created_at").eq("resolved", false).order("created_at", { ascending: false }).limit(100),
      isOwner ? db.from("payment_disputes").select("id, member_id, stripe_dispute_id, amount_cents, reason, status, created_at").eq("status", "open").order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
      db.from("verifications").select("id", { count: "exact", head: true }).eq("status", "pending"),
    ]);
    const today = new Date().toISOString().slice(0, 10);
    const weekAgo = new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10);
    const monthAgo = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
    const [{ data: spots }, vToday, vWeek, vMonth, vAll] = await Promise.all([
      db.from("founding_spots").select("free_total, free_used, paid_total, paid_used_or_held").eq("id", 1).maybeSingle(),
      db.from("site_visits").select("day", { count: "exact", head: true }).eq("day", today),
      db.from("site_visits").select("day", { count: "exact", head: true }).gte("day", weekAgo),
      db.from("site_visits").select("day", { count: "exact", head: true }).gte("day", monthAgo),
      db.from("site_visits").select("day", { count: "exact", head: true }),
    ]);
    const ticketIds = (tickets ?? []).map((t: any) => t.id);
    const { data: replies } = ticketIds.length
      ? await db.from("support_replies").select("id, ticket_id, from_staff, message, created_at").in("ticket_id", ticketIds).order("created_at")
      : { data: [] as any[] };
    const memberIds = [...new Set([...(tickets ?? []), ...(flags ?? []), ...((disputesRes.data as any[]) ?? [])].map((r: any) => r.member_id).filter(Boolean))];
    const { data: members } = memberIds.length
      ? await db.from("members").select("id, username, city, state, status").in("id", memberIds)
      : { data: [] as any[] };
    const disputes = (disputesRes.data as any[]) ?? [];
    const openTickets = (tickets ?? []).filter((t: any) => t.status !== "solved").length;
    return {
      isOwner,
      isAdmin,
      members: members ?? [],
      tickets: (tickets ?? []).map((t: any) => ({ ...t, replies: (replies ?? []).filter((r: any) => r.ticket_id === t.id) })),
      flags: flags ?? [],
      disputes,
      spots: spots ?? { free_total: 200, free_used: 0, paid_total: 300, paid_used_or_held: 0 },
      visits: { today: vToday.count ?? 0, week: vWeek.count ?? 0, month: vMonth.count ?? 0, all: vAll.count ?? 0 },
      pendingApprovals: (pendingRes as any).count ?? 0,
      openCount: openTickets + (flags ?? []).length + disputes.length + ((pendingRes as any).count ?? 0),
    };
  });

export const replyToTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { ticketId: string; message: string }) => ({ ticketId: String(d.ticketId), message: String(d.message).trim().slice(0, 2000) }))
  .handler(async ({ data, context }) => {
    const { db } = await staffRoles(context as Ctx);
    if (!data.message) return { ok: false as const };
    await db.from("support_replies").insert({ ticket_id: data.ticketId, author_id: context.userId, from_staff: true, message: data.message });
    await db.from("support_tickets").update({ status: "waiting_on_member", updated_at: new Date().toISOString() }).eq("id", data.ticketId);
    await audit(db, context.userId, "support_reply", null, { ticket_id: data.ticketId });
    return { ok: true as const };
  });

export const setTicketStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { ticketId: string; status: "open" | "waiting_on_member" | "solved" }) => {
    if (!["open", "waiting_on_member", "solved"].includes(d.status)) throw new Error("Bad status");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { db } = await staffRoles(context as Ctx);
    await db.from("support_tickets").update({ status: data.status, updated_at: new Date().toISOString() }).eq("id", data.ticketId);
    await audit(db, context.userId, "support_status", null, { ticket_id: data.ticketId, status: data.status });
    return { ok: true };
  });

async function banMember(db: any, actor: string, memberId: string, why: string) {
  const [{ data: priv }, { data: ver }] = await Promise.all([
    db.from("member_private").select("email, phone, device_ids").eq("member_id", memberId).maybeSingle(),
    db.from("verifications").select("id_number_hash").eq("member_id", memberId).not("id_number_hash", "is", null).order("created_at", { ascending: false }).limit(1),
  ]);
  const { data: m } = await db.from("members").select("city, state").eq("id", memberId).maybeSingle();
  await db.from("members").update({ status: "banned", hidden_from_browse: true }).eq("id", memberId);
  await db.from("banned_identities").insert({
    banned_member_id: memberId,
    email: priv?.email ?? null,
    phone: priv?.phone ?? null,
    device_id: priv?.device_ids?.[0] ?? null,
    id_number_hash: ver?.[0]?.id_number_hash ?? null,
    area: m?.city && m?.state ? `${m.city}, ${m.state}` : m?.state ?? null,
  });
  await audit(db, actor, "member_banned", memberId, { why });
}

export const actOnFlag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { flagId: string; action: "clear" | "reverify" | "ban" }) => {
    if (!["clear", "reverify", "ban"].includes(d.action)) throw new Error("Bad action");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { db, isAdmin } = await staffRoles(context as Ctx);
    const { data: flag } = await db.from("flags").select("id, member_id").eq("id", data.flagId).maybeSingle();
    if (!flag) return { ok: false as const, message: "Flag not found." };
    if (data.action === "ban") {
      
      if (flag.member_id) await banMember(db, context.userId, flag.member_id, "flag");
    }
    if (data.action === "reverify" && flag.member_id) {
      await db.from("members").update({ status: "on_hold" }).eq("id", flag.member_id);
    }
    await db.from("flags").update({ resolved: true }).eq("id", flag.id);
    await audit(db, context.userId, `flag_${data.action}`, flag.member_id, { flag_id: flag.id });
    return { ok: true as const };
  });

export const actOnDispute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { disputeId: string; action: "evidence" | "restore" | "ban"; evidence?: string }) => {
    if (!["evidence", "restore", "ban"].includes(d.action)) throw new Error("Bad action");
    return { ...d, evidence: d.evidence ? String(d.evidence).slice(0, 5000) : undefined };
  })
  .handler(async ({ data, context }) => {
    const { db, isOwner } = await staffRoles(context as Ctx);
    if (!isOwner) return { ok: false as const, message: "Owner only." };
    const { data: dsp } = await db.from("payment_disputes").select("*").eq("id", data.disputeId).maybeSingle();
    if (!dsp) return { ok: false as const, message: "Dispute not found." };
    if (data.action === "evidence") {
      if (!data.evidence?.trim()) return { ok: false as const, message: "Write a short explanation first." };
      try {
        const { createStripeClient } = await import("@/lib/stripe.server");
        const stripe = createStripeClient(dsp.environment === "live" ? "live" : "sandbox");
        await stripe.disputes.update(dsp.stripe_dispute_id, { evidence: { uncategorized_text: data.evidence }, submit: true });
      } catch (e) {
        console.error("dispute evidence failed", e);
        return { ok: false as const, message: "Payment provider didn't accept the evidence. Try again later." };
      }
      await db.from("payment_disputes").update({ status: "evidence_sent" }).eq("id", dsp.id);
    }
    if (data.action === "restore" && dsp.member_id) {
      await db.from("members").update({ status: "active" }).eq("id", dsp.member_id);
      await db.from("payment_disputes").update({ status: "restored" }).eq("id", dsp.id);
    }
    if (data.action === "ban" && dsp.member_id) {
      await banMember(db, context.userId, dsp.member_id, "payment_dispute");
      await db.from("payment_disputes").update({ status: "banned" }).eq("id", dsp.id);
    }
    await audit(db, context.userId, `dispute_${data.action}`, dsp.member_id, { dispute_id: dsp.id });
    return { ok: true as const };
  });

async function namesFor(db: any, ids: string[]) {
  const uniq = [...new Set(ids.filter(Boolean))];
  if (!uniq.length) return {} as Record<string, string>;
  const { data } = await db.from("members").select("id, username").in("id", uniq);
  return Object.fromEntries((data ?? []).map((m: any) => [m.id, m.username])) as Record<string, string>;
}

/** Live room monitor: rooms with recent activity plus the latest messages of one room (all statuses). */
export const getRoomMonitor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { roomId?: string | null }) => ({ roomId: d?.roomId ? String(d.roomId) : null }))
  .handler(async ({ data, context }) => {
    const { db } = await staffRoles(context as Ctx);
    const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const { data: recent } = await db.from("messages").select("room_id, status, created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(1000);
    const stats = new Map<string, { count: number; held: number; last: string }>();
    for (const m of recent ?? []) {
      const s = stats.get(m.room_id) ?? { count: 0, held: 0, last: m.created_at };
      s.count++; if (m.status === "held") s.held++;
      stats.set(m.room_id, s);
    }
    const { data: rooms } = await db.from("rooms").select("id, name, type, city, state, age_group");
    const list = (rooms ?? []).map((r: any) => ({ ...r, ...(stats.get(r.id) ?? { count: 0, held: 0, last: null }) }))
      .sort((a: any, b: any) => (b.last ?? "").localeCompare(a.last ?? "") || a.name.localeCompare(b.name));
    const roomId = data.roomId ?? list.find((r: any) => r.count)?.id ?? list[0]?.id ?? null;
    let messages: any[] = [];
    if (roomId) {
      const { data: msgs } = await db.from("messages").select("id, sender_id, body, status, created_at, audio_seconds").eq("room_id", roomId).order("created_at", { ascending: false }).limit(60);
      const names = await namesFor(db, (msgs ?? []).map((m: any) => m.sender_id));
      messages = (msgs ?? []).reverse().map((m: any) => ({ ...m, username: names[m.sender_id] ?? "Member" }));
    }
    return { rooms: list, roomId, messages };
  });

/** The flagged message and the messages just before it, for staff review. */
export const getFlagContext = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { flagId: string }) => ({ flagId: String(d.flagId) }))
  .handler(async ({ data, context }) => {
    const { db } = await staffRoles(context as Ctx);
    const { data: flag } = await db.from("flags").select("id, details").eq("id", data.flagId).maybeSingle();
    if (!flag) return { kind: "none" as const, messages: [] };
    const d = (flag.details ?? {}) as any;
    let target: any = null; let before: any[] = []; let kind: "room" | "chat" | "none" = "none";
    if (d.message_id) {
      kind = "room";
      const { data: m } = await db.from("messages").select("id, room_id, sender_id, body, status, created_at, audio_seconds").eq("id", d.message_id).maybeSingle();
      target = m;
      if (m) before = (await db.from("messages").select("id, sender_id, body, status, created_at, audio_seconds").eq("room_id", m.room_id).lt("created_at", m.created_at).order("created_at", { ascending: false }).limit(5)).data ?? [];
    } else if (d.chat_message_id) {
      kind = "chat";
      const { data: m } = await db.from("chat_messages").select("id, chat_id, sender_id, body, status, created_at, audio_seconds").eq("id", d.chat_message_id).maybeSingle();
      target = m;
      if (m) before = (await db.from("chat_messages").select("id, sender_id, body, status, created_at, audio_seconds").eq("chat_id", m.chat_id).lt("created_at", m.created_at).order("created_at", { ascending: false }).limit(5)).data ?? [];
    }
    const all = [...before.reverse(), ...(target ? [target] : [])];
    const names = await namesFor(db, all.map((m) => m.sender_id));
    await audit(db, context.userId, "view_flag_context", null, { flag_id: flag.id });
    return { kind, messages: all.map((m) => ({ id: m.id, username: names[m.sender_id] ?? "Member", body: m.body, status: m.status, created_at: m.created_at, audio_seconds: m.audio_seconds, flagged: m.id === target?.id })) };
  });

/** Staff hide/restore a room message from the monitor. */
export const staffSetMessageStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { messageId: string; status: "hidden" | "posted" }) => {
    if (!["hidden", "posted"].includes(d.status)) throw new Error("Bad status");
    return { messageId: String(d.messageId), status: d.status };
  })
  .handler(async ({ data, context }) => {
    const { db } = await staffRoles(context as Ctx);
    const { data: m } = await db.from("messages").select("id, room_id, sender_id").eq("id", data.messageId).maybeSingle();
    if (!m) return { ok: false as const };
    await db.from("messages").update({ status: data.status }).eq("id", m.id);
    await audit(db, context.userId, data.status === "hidden" ? "monitor_hide_message" : "monitor_restore_message", m.sender_id, { message_id: m.id, room_id: m.room_id });
    if (data.status === "hidden") {
      const ch = db.channel(`room:${m.room_id}`);
      await ch.send({ type: "broadcast", event: "hide", payload: { id: m.id } }).catch(() => {});
      db.removeChannel(ch);
    }
    return { ok: true as const };
  });

/** Lightweight poll for new flags and reports since a time. */
export const getAlertPulse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { since: string }) => ({ since: new Date(d.since).toISOString() }))
  .handler(async ({ data, context }) => {
    const { db } = await staffRoles(context as Ctx);
    const [{ data: flags }, { data: reports }] = await Promise.all([
      db.from("flags").select("id, member_id, type, risk, details, created_at").gt("created_at", data.since).order("created_at", { ascending: false }).limit(10),
      db.from("reports").select("id, reported_id, reason, created_at").gt("created_at", data.since).order("created_at", { ascending: false }).limit(10),
    ]);
    const names = await namesFor(db, [...(flags ?? []).map((f: any) => f.member_id), ...(reports ?? []).map((r: any) => r.reported_id)]);
    const alerts = [
      ...(flags ?? []).map((f: any) => ({ id: `f-${f.id}`, at: f.created_at, risk: f.risk as string, text: `${names[f.member_id] ?? "Member"} flagged: ${(f.details as any)?.reason ?? f.type}` })),
      ...(reports ?? []).map((r: any) => ({ id: `r-${r.id}`, at: r.created_at, risk: "medium", text: `${names[r.reported_id] ?? "Member"} reported: ${r.reason}` })),
    ].sort((a, b) => b.at.localeCompare(a.at));
    return { alerts };
  });

/** Sign-up contact details for staff view. Never sent to members. */
async function signupInfo(db: any, ids: string[]) {
  const map = new Map<string, { email: string | null; phone: string | null; last_name: string | null; birth_date: string | null }>();
  if (!ids.length) return map;
  const { data: priv } = await db.from("member_private").select("member_id, email, phone, last_name, birth_date").in("member_id", ids);
  for (const p of priv ?? []) map.set(p.member_id, { email: p.email, phone: p.phone, last_name: p.last_name, birth_date: p.birth_date });
  await Promise.all(ids.filter((id) => !map.get(id)?.email).map(async (id) => {
    const { data } = await db.auth.admin.getUserById(id);
    const cur = map.get(id) ?? { email: null, phone: null, last_name: null, birth_date: null };
    map.set(id, { ...cur, email: data?.user?.email ?? null });
  }));
  return map;
}

/** Staff team list. Any staff can view; only the owner can change it. */
export const listStaffTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db, isOwner } = await staffRoles(context as Ctx);
    const { data: roles } = await db.from("staff_roles").select("user_id, role, created_at").order("created_at");
    const ids = (roles ?? []).map((r: any) => r.user_id);
    const { data: mems } = ids.length ? await db.from("members").select("id, username, city, state, verified, founding_badge, status, last_active, created_at, bio, looking_for, body_type, gender, looking_to_meet, here_for, first_name").in("id", ids) : { data: [] as any[] };
    const info = await signupInfo(db, ids);
    const { ageOn } = await import("@/lib/age");
    const order = { owner: 0, admin: 1, moderator: 2 } as Record<string, number>;
    const team = (roles ?? []).map((r: any) => {
      const m = (mems ?? []).find((x: any) => x.id === r.user_id);
      return { userId: r.user_id, role: r.role as string, since: r.created_at, username: m?.username ?? "Staff", lastActive: m?.last_active ?? null, profile: m ? (() => { const i = info.get(r.user_id); return { ...m, ...i, age: i?.birth_date ? ageOn(i.birth_date) : null }; })() : null };
    }).sort((a: any, b: any) => (order[a.role] ?? 9) - (order[b.role] ?? 9));
    return { isOwner, me: context.userId, team };
  });

export const setStaffRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { username: string; role: "admin" | "moderator" | "remove" }) => ({
    username: String(d.username).trim().slice(0, 60),
    role: (["admin", "moderator", "remove"].includes(d.role) ? d.role : "moderator") as "admin" | "moderator" | "remove",
  }))
  .handler(async ({ data, context }) => {
    const { db, isOwner } = await staffRoles(context as Ctx);
    if (!isOwner) return { ok: false as const, message: "Only the owner can change the team." };
    const { data: m } = await db.from("members").select("id, username").ilike("username", data.username).maybeSingle();
    if (!m) return { ok: false as const, message: "No member with that username." };
    if (m.id === context.userId) return { ok: false as const, message: "You can't change your own role." };
    await db.from("staff_roles").delete().eq("user_id", m.id);
    if (data.role !== "remove") await db.from("staff_roles").insert({ user_id: m.id, role: data.role });
    await audit(db, context.userId, data.role === "remove" ? "staff_removed" : "staff_role_set", m.id, { role: data.role });
    return { ok: true as const, message: data.role === "remove" ? `${m.username} is no longer staff.` : `${m.username} is now ${data.role}.` };
  });

/** Searchable member directory for staff, with sign-up contact info. No GPS or ID details. */
export const listMembersAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { q?: string; status?: string }) => ({ q: String(d.q ?? "").trim().slice(0, 60), status: String(d.status ?? "all") }))
  .handler(async ({ data, context }) => {
    const { db } = await staffRoles(context as Ctx);
    let q = db.from("members").select("id, username, city, state, age_group, verified, founding_badge, status, last_active, created_at, bio, looking_for, body_type, gender, looking_to_meet, here_for, first_name", { count: "exact" }).order("created_at", { ascending: false }).limit(100);
    if (data.q) q = q.ilike("username", `%${data.q.replace(/[%_]/g, "")}%`);
    if (["active", "on_hold", "locked", "banned", "paused"].includes(data.status)) q = q.eq("status", data.status as any);
    const { data: rows, count } = await q;
    const ids = (rows ?? []).map((r) => r.id);
    const info = await signupInfo(db, ids);
    const { ageOn } = await import("@/lib/age");
    const members = (rows ?? []).map((r) => { const i = info.get(r.id); return { ...r, ...i, age: i?.birth_date ? ageOn(i.birth_date) : null }; });
    return { members, total: count ?? 0 };
  });

export type StaffMissing = { birth_date: boolean; first_name: boolean; last_name: boolean; gender: boolean; looking_to_meet: boolean };

/** Which sign-up details this staff member still needs to fill in. */
export const staffNeedsBirthDate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await staffRoles(context as Ctx);
    const [{ data: p }, { data: m }] = await Promise.all([
      db.from("member_private").select("birth_date, last_name").eq("member_id", context.userId).maybeSingle(),
      db.from("members").select("first_name, gender, looking_to_meet").eq("id", context.userId).maybeSingle(),
    ]);
    const pp = p as any, mm = m as any;
    const missing: StaffMissing = {
      birth_date: !pp?.birth_date,
      first_name: !mm?.first_name,
      last_name: !pp?.last_name,
      gender: !mm?.gender,
      looking_to_meet: !mm?.looking_to_meet,
    };
    // Gender and "looking for" are optional ("Prefer not to say"), so they never block the dashboard.
    return { needs: missing.birth_date || missing.first_name || missing.last_name, missing };
  });

const GENDER_V = ["man", "woman", "nonbinary"];
const MEET_V = ["women", "men", "everyone"];

/** Staff finish their own missing sign-up details (18+ birth date, names, gender, looking for). */
export const setStaffBirthDate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { birthDate?: string | undefined; firstName?: string | undefined; lastName?: string | undefined; gender?: string | undefined; lookingToMeet?: string | undefined }) => {
    const b = d.birthDate ? String(d.birthDate) : undefined;
    if (b && !/^\d{4}-\d{2}-\d{2}$/.test(b)) throw new Error("Enter your birth date.");
    const clean = (v?: string) => (v ? String(v).trim().slice(0, 40) : undefined);
    const g = d.gender && GENDER_V.includes(d.gender) ? d.gender : undefined;
    const l = d.lookingToMeet && MEET_V.includes(d.lookingToMeet) ? d.lookingToMeet : undefined;
    return { birthDate: b, firstName: clean(d.firstName), lastName: clean(d.lastName), gender: g, lookingToMeet: l };
  })
  .handler(async ({ data, context }) => {
    const { db } = await staffRoles(context as Ctx);
    const priv: Record<string, unknown> = {};
    const pub: Record<string, unknown> = {};
    if (data.birthDate) {
      const { ageOn } = await import("@/lib/age");
      const age = ageOn(data.birthDate);
      if (Number.isNaN(age) || age > 120) return { ok: false as const, message: "Please enter a real birth date." };
      if (age < 18) return { ok: false as const, message: "Staff must be 18 or older." };
      priv["birth_date"] = data.birthDate;
      const { data: group } = await db.rpc("age_group_for", { _birth: data.birthDate });
      if (group) pub["age_group"] = group;
    }
    if (data.lastName) priv["last_name"] = data.lastName;
    if (data.firstName) pub["first_name"] = data.firstName;
    if (data.gender) pub["gender"] = data.gender;
    if (data.lookingToMeet) pub["looking_to_meet"] = data.lookingToMeet;
    if (Object.keys(priv).length) {
      const { data: row } = await db.from("member_private").select("member_id").eq("member_id", context.userId).maybeSingle();
      const r = row
        ? await db.from("member_private").update({ ...priv, updated_at: new Date().toISOString() } as any).eq("member_id", context.userId)
        : await db.from("member_private").insert({ member_id: context.userId, ...priv } as any);
      if (r.error) return { ok: false as const, message: "Couldn't save. Try again." };
    }
    if (Object.keys(pub).length) {
      const r = await db.from("members").update(pub as any).eq("id", context.userId);
      if (r.error) return { ok: false as const, message: "Couldn't save. Try again." };
    }
    await audit(db, context.userId, "staff_profile_completed", context.userId, { fields: [...Object.keys(priv), ...Object.keys(pub)] });
    return { ok: true as const };
  });

/** Staff action on the member named in a report: ban, suspend (locked) or restore. Staff accounts can't be actioned here. */
export const actOnReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { reportId: string; action: "ban" | "suspend" | "restore" }) => {
    if (!["ban", "suspend", "restore"].includes(d.action)) throw new Error("Bad action");
    return { reportId: String(d.reportId), action: d.action };
  })
  .handler(async ({ data, context }) => {
    const { db } = await staffRoles(context as Ctx);
    const { data: rep } = await db.from("reports").select("id, reported_id").eq("id", data.reportId).maybeSingle();
    if (!rep) return { ok: false as const, message: "Report not found." };
    const { data: isStaffTarget } = await db.from("staff_roles").select("user_id").eq("user_id", rep.reported_id).limit(1);
    if (isStaffTarget?.length) return { ok: false as const, message: "Team members can't be banned or suspended from a report." };
    if (data.action === "ban") await banMember(db, context.userId, rep.reported_id, "report");
    if (data.action === "suspend") await db.from("members").update({ status: "locked" }).eq("id", rep.reported_id);
    if (data.action === "restore") await db.from("members").update({ status: "active" }).eq("id", rep.reported_id);
    if (data.action !== "restore") await db.from("reports").update({ resolved: true }).eq("id", rep.id);
    await audit(db, context.userId, `report_${data.action}`, rep.reported_id, { report_id: rep.id });
    return { ok: true as const };
  });

/** Staff-only: one member's full profile, sign-up info and all photos (signed links). */
export const getMemberAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data, context }) => {
    const { db, isOwner } = await staffRoles(context as Ctx);
    const { data: m } = await db.from("members").select("id, username, city, state, location_hidden, age_group, verified, founding_badge, status, last_active, created_at, bio, looking_for, body_type, gender, looking_to_meet, here_for, first_name, photo_path").eq("id", data.id).maybeSingle();
    if (!m) throw new Error("Member not found");
    const { data: capturedArea, error: areaError } = await db.from("member_private").select("location_city, location_state").eq("member_id", m.id).maybeSingle();
    if (areaError) throw new Error("Couldn't load captured location.");
    const info = (await signupInfo(db, [m.id])).get(m.id);
    const { ageOn } = await import("@/lib/age");
    const { data: gal } = await db.from("member_photos").select("path").eq("member_id", m.id).order("created_at");
    const paths = [m.photo_path, ...(gal ?? []).map((g: any) => g.path)].filter(Boolean) as string[];
    const urls: string[] = [];
    for (const p of paths) {
      const { data: s } = await db.storage.from("member-photos").createSignedUrl(p, 3600);
      if (s?.signedUrl) urls.push(s.signedUrl);
    }
    const { data: targetRoles, error: roleError } = await db.from("staff_roles").select("id").eq("user_id", m.id).limit(1);
    if (roleError) throw new Error("Couldn't load account permissions.");
    // RLS independently checks staff access; never query this from member-facing fetchers.
    const { data: signupNetwork, error: networkError } = await context.supabase.from("member_signup_network").select("ip_address, city, region, country, recorded_at").eq("member_id", m.id).maybeSingle();
    if (networkError) throw new Error("Couldn't load signup connection details.");
    const network = signupNetwork ? { ...signupNetwork, ip_address: typeof signupNetwork.ip_address === "string" ? signupNetwork.ip_address : null } : null;
    const { data: signinNetwork, error: signinError } = await context.supabase.from("member_signin_network").select("ip_address, city, region, country, recorded_at").eq("member_id", m.id).maybeSingle();
    if (signinError) throw new Error("Couldn't load sign-in connection details.");
    const signin = signinNetwork ? { ...signinNetwork, ip_address: typeof signinNetwork.ip_address === "string" ? signinNetwork.ip_address : null } : null;
    return { ...m, ...info, city: capturedArea?.location_city ?? m.city, state: capturedArea?.location_state ?? m.state, signupNetwork: network, signinNetwork: signin, age: info?.birth_date ? ageOn(info.birth_date) : null, photo_url: m.photo_path ? urls[0] ?? null : null, photos: urls, canManageAccount: isOwner, isStaffAccount: !!targetRoles?.length };
  });

/** Owner-only account controls; restoring does not silently verify an account. */
export const actOnMemberProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => memberActionSchema.parse(input))
  .handler(async ({ data, context }) => {
    // Authorize with the caller's RLS-scoped client before loading privileged clients.
    const { data: owner, error: ownerError } = await context.supabase.rpc("has_staff_role", { _user_id: context.userId, _role: "owner" });
    if (ownerError || !owner) throw new Error("Only the owner can change accounts from a profile.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const [{ data: member, error: memberError }, { data: roles, error: roleError }] = await Promise.all([
      db.from("members").select("id, status, verified").eq("id", data.memberId).maybeSingle(),
      db.from("staff_roles").select("id").eq("user_id", data.memberId).limit(1),
    ]);
    if (memberError || roleError || !member) throw new Error("Couldn't load this member.");
    checkMemberAction(!!owner, !!roles?.length, data.action);
    if (data.action === "approve" && member.status === "banned") throw new Error("Restore this banned account before approving it.");
    const patch: Database["public"]["Tables"]["members"]["Update"] = memberActionPatch(data.action);
    if (data.action === "approve") {
      const birth = validatePersonalApproval(data.birthDate, data.confirmedIdentityAndAge);
      const { data: group, error: groupError } = await db.rpc("age_group_for", { _birth: birth });
      if (groupError || !group) throw new Error("Couldn't confirm this birth date.");
      const { error } = await db.from("member_private").upsert({ member_id: member.id, birth_date: birth, updated_at: new Date().toISOString() }, { onConflict: "member_id" });
      if (error) throw new Error("Couldn't save the birth date. Try again.");
      patch.age_group = group;
      // Existing submissions use the real owner's session so review triggers stamp the owner.
      const { error: reviewError } = await context.supabase.from("verifications").update({ status: "approved", birth_date: birth }).eq("member_id", member.id).eq("status", "pending");
      if (reviewError) throw new Error("Couldn't approve the pending ID review.");
    }
    if (data.action === "restore" && member.status === "banned") {
      const { error } = await db.from("banned_identities").delete().eq("banned_member_id", member.id);
      if (error) throw new Error("Couldn't remove this account's ban.");
      patch.hidden_from_browse = false;
    }
    if (data.action === "ban") {
      const [{ data: priv, error: privateError }, { data: ver, error: verificationError }] = await Promise.all([
        db.from("member_private").select("email, phone, device_ids").eq("member_id", member.id).maybeSingle(),
        db.from("verifications").select("id_number_hash").eq("member_id", member.id).not("id_number_hash", "is", null).order("created_at", { ascending: false }).limit(1),
      ]);
      if (privateError || verificationError) throw new Error("Couldn't load the information needed for this ban.");
      const { error: banError } = await db.from("banned_identities").insert({ banned_member_id: member.id, email: priv?.email ?? null, phone: priv?.phone ?? null, device_id: priv?.device_ids?.[0] ?? null, id_number_hash: ver?.[0]?.id_number_hash ?? null });
      if (banError) throw new Error("Couldn't record the ban.");
    }
    const { error: updateError } = await db.from("members").update(patch).eq("id", member.id);
    if (updateError) throw new Error("Couldn't update the account. Try again.");
    const { error: auditError } = await db.from("audit_log").insert({ actor_id: context.userId, action: data.action === "approve" ? "manual_verify" : `profile_${data.action}`, target_member_id: member.id, details: { previous_status: member.status, previous_verified: member.verified, source: "owner_profile", ...(data.action === "approve" ? { identity_and_age_attested: true, note: "Owner personally confirmed identity and adult age; ID upload bypassed." } : {}) } });
    if (auditError) throw new Error("Account updated, but the staff record couldn't be saved. Check before retrying.");
    return { ok: true as const };
  });
