import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ImagePlus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getImageUrl } from "@/lib/voice.functions";
import { cn } from "@/lib/utils";

const MAX_BYTES = 10 * 1024 * 1024;

/** Photo button: pick a picture, upload to the member's own folder, then send. */
export function ImagePicker({ userId, disabled, onSend }: { userId: string | undefined; disabled?: boolean; onSend: (path: string) => Promise<void> }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f || !userId) return;
    setErr(null);
    if (!f.type.startsWith("image/")) return setErr("Pick a photo.");
    if (f.size > MAX_BYTES) return setErr("Photo is over 10 MB.");
    setBusy(true);
    const ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "jpg";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("chat-images").upload(path, f, { contentType: f.type });
    if (error) { setErr("Photo didn't upload. Try again."); setBusy(false); return; }
    try { await onSend(path); } catch { setErr("Photo didn't send. Try again."); }
    setBusy(false);
  }
  return (
    <div className="relative shrink-0">
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={pick} />
      <button type="button" disabled={disabled || busy} onClick={() => ref.current?.click()} aria-label="Send a photo"
        className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border-strong bg-surface-2 text-secondary-foreground disabled:opacity-50">
        <ImagePlus className={cn("h-5 w-5", busy && "animate-pulse")} />
      </button>
      {err && <p role="alert" className="absolute bottom-14 left-0 w-56 rounded-xl bg-card p-2 text-sm text-primary">{err}</p>}
    </div>
  );
}

/** Shows a photo from a message; tap to view full screen. */
export function ChatPhoto({ kind, id }: { kind: "room" | "dm"; id: string }) {
  const get = useServerFn(getImageUrl);
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { void get({ data: { kind, id } }).then((r) => setUrl(r.url)).catch(() => setUrl(null)); }, [kind, id]);
  if (!url) return <div className="h-40 w-48 animate-pulse rounded-xl bg-surface-2" />;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Open photo" className="block">
        <img src={url} alt="Photo in chat" className="max-h-72 max-w-full rounded-xl object-cover" loading="lazy" />
      </button>
      {open && (
        <div role="dialog" aria-label="Photo" className="fixed inset-0 z-[100] flex items-center justify-center bg-background/95 p-4" onClick={() => setOpen(false)}>
          <button aria-label="Close" className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-card text-foreground"><X className="h-6 w-6" /></button>
          <img src={url} alt="Photo in chat" className="max-h-full max-w-full rounded-xl object-contain" />
        </div>
      )}
    </>
  );
}
