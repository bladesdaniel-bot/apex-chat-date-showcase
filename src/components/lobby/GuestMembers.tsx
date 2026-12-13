import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Lock, MessageCircle, Rose } from "lucide-react";
import { getPublicGallery, listPublicMembers, type PublicMember } from "@/lib/public-members.functions";
import { bodyTypeLabel, genderLabel, lookingToMeetLabel } from "@/lib/body-type";
import { HereForTag } from "./HereForTag";
import { VerifiedBadge } from "./VerifiedBadge";
import { activeLabel, initialTint, isOnline } from "./Avatar";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const place = (m: PublicMember) => [m.city, m.state].filter(Boolean).join(", ") || "Location hidden";
const tag = (h: PublicMember["here_for"]) => (h === "just_chatting" ? "chatting" : h);

function Photo({ m, className, blurred }: { m: PublicMember; className?: string; blurred?: boolean | undefined }) {
  return (
    <div className={cn("flex items-center justify-center overflow-hidden bg-card font-display font-bold", initialTint(m.username), className)}>
      {m.photo_url ? <img src={m.photo_url} alt="" className={cn("h-full w-full object-cover object-top", blurred && "scale-125 blur-2xl")} /> : m.username.charAt(0).toUpperCase()}
    </div>
  );
}

/** View-only member grid for visitors who haven't joined. */
export function GuestMembers({ limit, blurPhotos = true }: { limit?: number; blurPhotos?: boolean | undefined }) {
  const fetchList = useServerFn(listPublicMembers);
  const q = useQuery({ queryKey: ["public-members"], queryFn: () => fetchList(), refetchInterval: 60000 });
  const [open, setOpen] = useState<PublicMember | null>(null);
  const list = limit ? (q.data ?? []).slice(0, limit) : q.data ?? [];
  if (q.isLoading) return <p className="text-muted-foreground">Loading members…</p>;
  if (q.isError) return <p className="text-destructive">Couldn't load members. Try again.</p>;
  if (!list.length) return <p className="rounded-2xl border border-border bg-card p-6 text-secondary-foreground">Be one of the first verified members.</p>;
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {list.map((m) => {
          const on = isOnline(m.last_active);
          return (
            <li key={m.id}>
              <button onClick={() => setOpen(m)} className="w-full rounded-2xl border border-border bg-surface-2 p-3 text-left hover:border-border-strong">
                <div className="relative">
                  <Photo m={m} className="aspect-[4/5] w-full rounded-xl text-4xl" blurred={blurPhotos} />
                  <span className={cn("absolute right-2 top-2 h-3 w-3 rounded-full", on ? "bg-success" : "bg-destructive")} aria-label={on ? "Online" : "Offline"} />
                </div>
                <p className="mt-3 flex items-center gap-1 truncate font-semibold">{m.username}<VerifiedBadge /></p>
                <p className="truncate text-sm text-muted-foreground">{genderLabel(m.gender) ? `${genderLabel(m.gender)} · ` : ""}{m.age != null ? `${m.age} · ` : ""}{place(m)}</p>
                {lookingToMeetLabel(m.looking_to_meet) && <p className="truncate text-sm text-romance">Seeking {lookingToMeetLabel(m.looking_to_meet)}</p>}
                <div className="mt-2 flex items-center justify-between gap-2">
                  <HereForTag kind={tag(m.here_for)} />
                  <span className={cn("truncate text-xs", on ? "text-success" : "text-muted-foreground")}>{on ? "Online" : activeLabel(m.last_active)}</span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      <GuestProfileSheet m={open} onClose={() => setOpen(null)} blurred={blurPhotos} />
    </>
  );
}

function GuestProfileSheet({ m, onClose, blurred }: { m: PublicMember | null; onClose: () => void; blurred?: boolean | undefined }) {
  const fetchGallery = useServerFn(getPublicGallery);
  const g = useQuery({ queryKey: ["public-gallery", m?.id], queryFn: () => fetchGallery({ data: { id: m!.id } }), enabled: !!m });
  const [locked, setLocked] = useState(false);
  const name = m?.first_name || m?.username;
  return (
    <Sheet open={!!m} onOpenChange={(o) => { if (!o) { setLocked(false); onClose(); } }}>
      <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-2xl border-border bg-background">
        {m && (
          <div className="mx-auto max-w-md space-y-4 pb-6">
            <div className="relative">
              <Photo m={m} className="aspect-[4/5] w-full rounded-2xl text-6xl" blurred={blurred} />
              <span className={cn("absolute right-3 top-3 h-4 w-4 rounded-full", isOnline(m.last_active) ? "bg-success" : "bg-destructive")} />
              {blurred && m.photo_url && (
                <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 rounded-b-2xl bg-card/85 py-2 text-sm font-semibold text-primary">
                  <Lock className="h-4 w-4" aria-hidden />Join to see photos
                </span>
              )}
            </div>
            <div>
              <SheetTitle className="flex items-center gap-1 font-display text-2xl">{m.username}<VerifiedBadge /></SheetTitle>
              {m.first_name && <p className="text-secondary-foreground">{m.first_name}</p>}
              <p className="text-sm text-muted-foreground">{[genderLabel(m.gender), m.age, place(m)].filter(Boolean).join(" · ")}</p>
              {lookingToMeetLabel(m.looking_to_meet) && <p className="text-sm text-romance">Seeking {lookingToMeetLabel(m.looking_to_meet)}</p>}
              {bodyTypeLabel(m.body_type) && <p className="text-sm text-muted-foreground">Body type: {bodyTypeLabel(m.body_type)}</p>}
            </div>
            {m.bio && <div><h3 className="font-semibold">About me</h3><p className="mt-1 whitespace-pre-line text-secondary-foreground">{m.bio}</p></div>}
            {m.looking_for && <div><h3 className="font-semibold">What I'm looking for</h3><p className="mt-1 whitespace-pre-line text-secondary-foreground">{m.looking_for}</p></div>}
            {!!g.data?.length && (
              <ul className="grid grid-cols-3 gap-2">
                {g.data.map((u) => <li key={u}><img src={u} alt="" className={cn("aspect-square w-full rounded-xl object-cover object-top", blurred && "scale-125 blur-2xl")} /></li>)}
              </ul>
            )}
            {locked ? (
              <div className="rounded-2xl border border-primary/50 bg-card p-4">
                <p className="flex items-center gap-2 font-semibold"><Lock className="h-4 w-4 text-primary" aria-hidden />Join to message {name}</p>
                <p className="mt-1 text-sm text-secondary-foreground">Every member is 18+ and verified with a real ID to keep bots and scammers out.</p>
                <div className="mt-3 flex gap-2">
                  <Link to="/join" className="flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-primary font-semibold text-primary-foreground">Verify and join</Link>
                  <Link to="/join" search={{ mode: "login" }} className="flex min-h-12 flex-1 items-center justify-center rounded-2xl border border-border-strong font-medium">Log in</Link>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <button onClick={() => setLocked(true)} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary font-semibold text-primary-foreground"><MessageCircle className="h-4 w-4" aria-hidden />Message</button>
                <button onClick={() => setLocked(true)} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-romance/60 font-medium text-romance"><Rose className="h-4 w-4" aria-hidden />Send a rose</button>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
