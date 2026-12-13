import { useEffect, useState } from "react";
import { BadgeCheck, Camera, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { GhostButton } from "@/components/lobby/ui";
import { SelfieCapture } from "@/components/lobby/SelfieCapture";

function useSignedUrl(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return setUrl(null);
    supabase.storage.from("member-photos").createSignedUrl(path, 3600).then(({ data }) => setUrl(data?.signedUrl ?? null));
  }, [path]);
  return url;
}

function takenOn(iso: string | null | undefined) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/**
 * The member's verified selfie: a live camera photo that can't be deleted, only replaced by a new selfie.
 * editable = the member's own profile (shows Retake). Otherwise it's read-only for other members.
 */
export function VerifiedSelfie({ path, takenAt, editable = false }: { path: string | null | undefined; takenAt: string | null | undefined; editable?: boolean }) {
  const url = useSignedUrl(path);
  const [open, setOpen] = useState(false);
  const [retaking, setRetaking] = useState(false);
  const date = takenOn(takenAt);

  if (!path && !editable) {
    return <p className="mt-4 text-sm text-muted-foreground">No verified selfie yet.</p>;
  }

  return (
    <div className="mt-6 rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => url && setOpen(true)}
          className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-success bg-background"
          aria-label="View verified selfie"
          disabled={!url}
        >
          {url ? <img src={url} alt="Verified selfie" className="h-full w-full object-cover object-top" /> : <Camera className="h-8 w-8 text-muted-foreground" aria-hidden />}
        </button>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold">
            <BadgeCheck className="h-5 w-5 text-success" aria-hidden /> {path ? "Verified selfie" : "No verified selfie yet"}
          </p>
          <p className="text-sm text-secondary-foreground">
            {path ? `Original live photo${date ? ` · taken ${date}` : ""}` : "Take a live selfie so members know you're real."}
          </p>
          {path && editable && <p className="mt-1 text-xs text-muted-foreground">It can't be deleted, only replaced with a new selfie.</p>}
        </div>
      </div>

      {editable && !retaking && (
        <GhostButton className="mt-4" onClick={() => setRetaking(true)}>
          <Camera className="mr-2 h-4 w-4" /> {path ? "Retake selfie" : "Take your verified selfie"}
        </GhostButton>
      )}
      {editable && retaking && (
        <div className="mt-4">
          <SelfieCapture onSaved={() => setRetaking(false)} />
          <GhostButton className="mt-2" onClick={() => setRetaking(false)}>Cancel</GhostButton>
        </div>
      )}

      {open && url && (
        <div className="fixed inset-0 z-[80] flex flex-col bg-background/95" role="dialog" aria-label="Verified selfie">
          <div className="flex items-center justify-between p-3">
            <span className="text-sm text-secondary-foreground">Verified selfie{date ? ` · taken ${date}` : ""}</span>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-card"><X className="h-5 w-5" /></button>
          </div>
          <div className="flex flex-1 items-center justify-center px-2 pb-6">
            <img src={url} alt="Verified selfie" className="max-h-full max-w-full rounded-xl object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}
