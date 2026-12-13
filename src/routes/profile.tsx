import { PhotoGallery } from "@/components/lobby/PhotoGallery";
import { VerifiedSelfie } from "@/components/lobby/VerifiedSelfie";
import { toJpeg } from "@/components/lobby/SelfieCapture";
import { hasAnyFace } from "@/lib/face-check";
import { GENDERS, BODY_TYPES, BIO_MAX, LOOKING_FOR_MAX , LOOKING_TO_MEET } from "@/lib/body-type";
import { createFileRoute, Link, useRouter, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Camera, ChevronLeft, Eye, User } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listProfileViewers } from "@/lib/views.functions";
import { getMyBirthDate } from "@/lib/verification.functions";
import { ageFrom, openDirectChat } from "@/lib/members.functions";
import { toast } from "sonner";
import { MemberAvatar } from "@/components/lobby/Avatar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type Member } from "@/hooks/use-auth";
import { HereForTag } from "@/components/lobby/HereForTag";
import { VerifiedBadge } from "@/components/lobby/VerifiedBadge";
import { FormError, PrimaryButton } from "@/components/lobby/ui";
import { formatArea } from "@/lib/us-states";
import { cn } from "@/lib/utils";
import { BlockedMembers } from "@/components/lobby/BlockedMembers";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Your profile | Apex Chat Date" },
      { name: "description", content: "Show people who you are and what you're here for." },
      { property: "og:title", content: "Your profile | Apex Chat Date" },
      { property: "og:description", content: "Show people who you are and what you're here for." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

type HereFor = Member["here_for"];
const OPTIONS: { v: HereFor; title: string; body: string }[] = [
  { v: "dating", title: "Dating", body: "Looking to meet someone special" },
  { v: "friends", title: "Friends", body: "New people to hang out with" },
  { v: "just_chatting", title: "Just chatting", body: "Here for good conversation" },
];
const tagKind = (h: HereFor) => (h === "just_chatting" ? "chatting" : h);

export function usePhotoUrl(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return setUrl(null);
    supabase.storage.from("member-photos").createSignedUrl(path, 3600).then(({ data }) => setUrl(data?.signedUrl ?? null));
  }, [path]);
  return url;
}

function ProfilePage() {
  const router = useRouter();
  const { ready, member, refresh } = useAuth();
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [lookingFor, setLookingFor] = useState("");
  const [bodyType, setBodyType] = useState("");
  const [gender, setGender] = useState("");
  const [lookingToMeet, setLookingToMeet] = useState("");
  const [hereFor, setHereFor] = useState<HereFor>("just_chatting");
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const photoUrl = usePhotoUrl(member?.photo_path);
  const loadBirth = useServerFn(getMyBirthDate);
  const birthQ = useQuery({ queryKey: ["my-birth", member?.id], queryFn: () => loadBirth(), enabled: !!member });
  const myAge = ageFrom(birthQ.data?.birthDate ?? null);

  useEffect(() => {
    if (!member) return;
    setUsername(member.username);
    setBio(member.bio ?? "");
    setLookingFor(member.looking_for ?? "");
    setBodyType(member.body_type ?? "");
    setGender(member.gender ?? "");
    setLookingToMeet(member.looking_to_meet ?? "");
    setHereFor(member.here_for);
    setHidden(member.hidden_from_browse);
  }, [member]);

  if (!ready) return null;
  if (!member) {
    return (
      <section className="mx-auto max-w-lg px-4 py-12">
        <h1 className="text-3xl font-bold">Your profile</h1>
        <Link to="/join" className="mt-6 flex min-h-12 items-center justify-center rounded-2xl bg-primary font-semibold text-primary-foreground">Log in</Link>
      </section>
    );
  }

  const place = !member.location_hidden && member.state ? formatArea({ city: member.city, state: member.state }, member.show_city_or_state === "state") : null;
  const fullPlace = member.state ? formatArea({ city: member.city, state: member.state }) : null;
  const dirty = username !== member.username || bio !== (member.bio ?? "") || lookingFor !== (member.looking_for ?? "") || bodyType !== (member.body_type ?? "") || gender !== (member.gender ?? "") || lookingToMeet !== (member.looking_to_meet ?? "") || hereFor !== member.here_for || hidden !== member.hidden_from_browse;

  // Main profile picture: any photo from their gallery, as long as there's a face in it (group shots are fine).
  async function uploadPhoto(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose a photo.");
    if (file.size > 25 * 1024 * 1024) return setError("That photo is too large.");
    setUploading(true);
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (!(await hasAnyFace(img))) {
        setUploading(false);
        return setError("We couldn't find a face in that photo. Your main picture needs to show you.");
      }
      const blob = await toJpeg(img);
      if (!blob) { setUploading(false); return setError("Couldn't read that photo. Try another one."); }
      const path = `${member!.id}/avatar-${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage.from("member-photos").upload(path, blob, { contentType: "image/jpeg" });
      if (upErr) { setUploading(false); return setError("Upload failed. Try again."); }
      const old = member!.photo_path;
      const { error: saveErr } = await supabase.from("members").update({ photo_path: path }).eq("id", member!.id);
      if (saveErr) { setUploading(false); return setError("Couldn't save your photo. Try again."); }
      // Never remove the verified selfie (the database protects it anyway).
      if (old && old !== member!.selfie_path) await supabase.storage.from("member-photos").remove([old]);
      await refresh();
    } catch {
      setError("We couldn't check that photo. Check your connection and try again.");
    } finally {
      URL.revokeObjectURL(url);
    }
    setUploading(false);
  }

  async function save() {
    setError(null);
    setSaved(false);
    if (!/^[A-Za-z0-9_]{3,24}$/.test(username)) return setError("Username: 3-24 letters, numbers or _.");
    if (bio.length > BIO_MAX) return setError(`Bio is ${BIO_MAX} characters max.`);
    if (lookingFor.length > LOOKING_FOR_MAX) return setError(`"What I'm looking for" is ${LOOKING_FOR_MAX} characters max.`);
    setBusy(true);
    const { error } = await supabase
      .from("members")
      .update({ username, bio: bio.trim() || null, looking_for: lookingFor.trim() || null, body_type: bodyType || null, gender: gender || null, looking_to_meet: lookingToMeet || null, here_for: hereFor, hidden_from_browse: hidden })
      .eq("id", member!.id);
    setBusy(false);
    if (error) {
      const m = `${error.message} ${error.details ?? ""}`;
      const field = error.code === "23505" || /username/i.test(m) ? "username"
        : /bio/i.test(m) ? "bio" : /looking_to_meet/i.test(m) ? "looking_to_meet"
        : /looking_for/i.test(m) ? "looking_for" : /body_type/i.test(m) ? "body_type" : /gender/i.test(m) ? "gender" : null;
      const msgs: Record<string, string> = {
        username: error.code === "23505" ? "That username is taken. Pick another." : "Check your username: 3-24 letters, numbers or _.",
        bio: `Check "About me" (max ${BIO_MAX} characters).`,
        looking_for: `Check "What I'm looking for" (max ${LOOKING_FOR_MAX} characters).`,
        looking_to_meet: 'Check "I am looking for" and pick again.',
        body_type: 'Check "Body type" and pick again.',
        gender: 'Check "I am a" and pick again.',
      };
      if (field) {
        const el = document.querySelector<HTMLElement>(`[data-field="${field}"]`);
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.focus();
      }
      return setError((field && msgs[field]) || "Couldn't save. Check your connection and try again.");
    }
    await refresh();
    setSaved(true);
  }

  return (
    <section className="mx-auto w-full max-w-lg px-4 py-6 sm:py-10">
      <div className="mb-6 flex items-center gap-4">
        <button type="button" onClick={() => router.history.back()} aria-label="Back" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="text-4xl font-bold">Your profile</h1>
      </div>

      <div className="flex items-center gap-5">
        <label className="relative flex h-28 w-28 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-romance bg-card" aria-label="Change photo">
          {photoUrl ? <img src={photoUrl} alt="" className="h-full w-full object-cover object-top" /> : <User className="h-12 w-12 text-secondary-foreground" />}
          <span className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Camera className="h-4 w-4" />
          </span>
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => uploadPhoto(e.target.files?.[0])} disabled={uploading} />
        </label>
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-display text-3xl font-bold">
            <span className="truncate">{member.username}</span>
            {member.verified && <VerifiedBadge className="[&_svg]:h-6 [&_svg]:w-6" />}
          </p>
          {(member as { first_name?: string | null }).first_name && <p className="text-lg">{(member as { first_name?: string | null }).first_name}</p>}
          <p className="mt-1 text-secondary-foreground">
            {[myAge != null ? `Age ${myAge}` : null, fullPlace ?? "Location not verified", member.age_group].filter(Boolean).join(" · ")}
          </p>
          {member.founding_badge && (
            <span className="mt-2 inline-flex rounded-full border border-primary/50 bg-primary/15 px-3 py-1 text-sm font-semibold text-primary">
              Founding Member
            </span>
          )}
          {uploading && <p className="mt-1 text-sm text-muted-foreground">Uploading photo...</p>}
        </div>
      </div>
      {!member.state && (
        <Link to="/location" className="mt-3 inline-flex min-h-11 items-center text-sm text-primary underline">Verify your location</Link>
      )}


      <label className="mt-8 block">
        <span className="mb-1.5 block text-sm text-secondary-foreground">Username</span>
        <input data-field="username" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={24} autoComplete="username"
          className="min-h-12 w-full rounded-xl border border-border bg-card px-4 text-base focus:border-primary focus:outline-none" />
      </label>
      <label className="mt-4 block">
        <span className="mb-1.5 flex justify-between text-sm text-secondary-foreground">
          <span>About me</span><span>{bio.length}/{BIO_MAX}</span>
        </span>
        <textarea data-field="bio" value={bio} onChange={(e) => setBio(e.target.value.slice(0, BIO_MAX))} rows={6} placeholder="Tell people about yourself"
          className="w-full rounded-xl border border-border bg-card px-4 py-3 text-base placeholder:text-muted-foreground focus:border-primary focus:outline-none" />
      </label>
      <label className="mt-4 block">
        <span className="mb-1.5 flex justify-between text-sm text-secondary-foreground">
          <span>What I'm looking for</span><span>{lookingFor.length}/{LOOKING_FOR_MAX}</span>
        </span>
        <textarea data-field="looking_for" value={lookingFor} onChange={(e) => setLookingFor(e.target.value.slice(0, LOOKING_FOR_MAX))} rows={3} placeholder="The kind of person or connection you want"
          className="w-full rounded-xl border border-border bg-card px-4 py-3 text-base placeholder:text-muted-foreground focus:border-primary focus:outline-none" />
      </label>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-sm text-secondary-foreground">I am a</span>
        <select data-field="gender" value={gender} onChange={(e) => setGender(e.target.value)}
          className="min-h-12 w-full rounded-xl border border-border bg-card px-4 text-base focus:border-primary focus:outline-none">
          <option value="">Prefer not to say</option>
          {GENDERS.map((g) => <option key={g.v} value={g.v}>{g.label}</option>)}
        </select>
      </label>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-sm text-secondary-foreground">I am looking for</span>
        <select data-field="looking_to_meet" value={lookingToMeet} onChange={(e) => setLookingToMeet(e.target.value)}
          className="min-h-12 w-full rounded-xl border border-border bg-card px-4 text-base focus:border-primary focus:outline-none">
          <option value="">Prefer not to say</option>
          {LOOKING_TO_MEET.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
        </select>
      </label>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-sm text-secondary-foreground">Body type</span>
        <select data-field="body_type" value={bodyType} onChange={(e) => setBodyType(e.target.value)}
          className="min-h-12 w-full rounded-xl border border-border bg-card px-4 text-base focus:border-primary focus:outline-none">
          <option value="">Prefer not to say</option>
          {BODY_TYPES.map((b) => <option key={b.v} value={b.v}>{b.label}</option>)}
        </select>
      </label>
      <p className="mt-2 text-sm text-muted-foreground">Age group comes from your verified ID and updates on your birthday.</p>

      <h2 className="mt-8 text-xl font-semibold">I'm here for</h2>
      <div className="mt-3 space-y-3" role="radiogroup">
        {OPTIONS.map((o) => {
          const on = hereFor === o.v;
          return (
            <button key={o.v} type="button" role="radio" aria-checked={on} onClick={() => setHereFor(o.v)}
              className={cn("flex w-full items-center justify-between gap-4 rounded-2xl border p-5 text-left",
                on ? "border-2 border-romance bg-romance-soft" : "border-border bg-card")}>
              <span>
                <span className="block text-lg font-semibold">{o.title}</span>
                <span className="block text-secondary-foreground">{o.body}</span>
              </span>
              <span className={cn("h-7 w-7 shrink-0 rounded-full border-2", on ? "border-romance bg-romance" : "border-border-strong")} aria-hidden />
            </button>
          );
        })}
      </div>

      <h2 className="mt-8 text-xl font-semibold">How you show up in rooms</h2>
      <div className="mt-3 flex gap-3 rounded-2xl border border-border bg-card p-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-2 font-semibold text-verified">
          {photoUrl ? <img src={photoUrl} alt="" className="h-full w-full object-cover object-top" /> : (username[0] ?? "?").toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold">{username || "you"}</span>
            {member.verified && <VerifiedBadge />}
            {place && <span className="text-secondary-foreground">· {place}</span>}
            <HereForTag kind={tagKind(hereFor)} />
          </p>
          <p className="mt-2 rounded-2xl bg-background px-4 py-3">New here! Is this room always this friendly?</p>
        </div>
      </div>

      <VerifiedSelfie path={member.selfie_path} takenAt={member.selfie_taken_at} editable />
      <PhotoGallery memberId={member.id} editable />
      <h2 className="mt-8 text-xl font-semibold">Privacy</h2>
      <label className="mt-3 flex min-h-14 items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5">
        <span>
          <span className="block font-semibold">Show me in Members near you</span>
          <span className="block text-sm text-secondary-foreground">Turn off to stay out of browse. You can still chat in rooms.</span>
        </span>
        <input type="checkbox" checked={!hidden} onChange={(e) => setHidden(!e.target.checked)} className="h-7 w-7 shrink-0 accent-primary" />
      </label>

      {member.verified && <ProfileViewers />}
      <BlockedMembers userId={member.id} />

      <div className="mt-6 space-y-3">
        <FormError>{error}</FormError>
        {saved && !dirty && <p className="text-sm text-success">Saved.</p>}
        <PrimaryButton onClick={save} disabled={!dirty || busy}>{busy ? "Saving..." : "Save profile"}</PrimaryButton>
      </div>

      <p className="mt-8 text-secondary-foreground">
        You can change this anytime. Members can filter the list so they only see people here for the same thing.
      </p>
    </section>
  );
}

function ago(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return m < 1 ? "Just now" : `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "Yesterday" : `${d} days ago`;
}

function ProfileViewers() {
  const fetchViewers = useServerFn(listProfileViewers);
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ["profile-viewers"], queryFn: () => fetchViewers() });
  const list = q.data ?? [];
  return (
    <div className="mt-8">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="flex min-h-14 w-full items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 text-left">
        <span className="flex items-center gap-3">
          <Eye className="h-5 w-5 text-primary" aria-hidden />
          <span>
            <span className="block font-semibold">Who viewed your profile</span>
            <span className="block text-sm text-secondary-foreground">Last 30 days</span>
          </span>
        </span>
        <span className="rounded-full bg-primary/15 px-3 py-1 text-sm font-semibold text-primary">{q.isLoading ? "..." : list.length}</span>
      </button>
      {open && (
        <ul className="mt-3 space-y-2">
          {!q.isLoading && list.length === 0 && <li className="rounded-2xl bg-card p-4 text-secondary-foreground">No views yet. Chat in rooms to get noticed.</li>}
          {list.map((v) => (
            <li key={v.id} className="flex items-center gap-2 rounded-2xl border border-border bg-card p-3">
              <Link to="/members" search={{ view: v.id }} className="flex min-h-12 min-w-0 flex-1 items-center gap-3" aria-label={`View ${v.username}'s profile`}>
                <MemberAvatar name={v.username} path={v.photo_path} className="h-12 w-12 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 font-semibold"><span className="truncate">{v.username}</span>{v.verified && <VerifiedBadge />}</p>
                  <p className="truncate text-sm text-secondary-foreground">{[v.age, [v.city, v.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ")} · {ago(v.viewed_at)}</p>
                </div>
              </Link>
              <ViewerMessageButton id={v.id} />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm text-muted-foreground">Turn off "Show me in Members near you" to look at profiles without showing up here.</p>
    </div>
  );
}

function ViewerMessageButton({ id }: { id: string }) {
  const open = useServerFn(openDirectChat);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  async function go() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await open({ data: { toId: id } });
      if (!r.ok) { toast.error(r.message); return; }
      navigate({ to: "/messages/$chatId", params: { chatId: r.chatId } });
    } catch { toast.error("Couldn't open the chat. Try again."); } finally { setBusy(false); }
  }
  return (
    <button type="button" onClick={go} disabled={busy}
      className="min-h-11 shrink-0 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
      {busy ? "..." : "Message"}
    </button>
  );
}
