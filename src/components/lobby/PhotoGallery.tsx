import { useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const GALLERY_MAX = 15;
type Photo = { id: string; path: string; url: string | null };

function useGallery(memberId: string | null | undefined) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  async function load() {
    if (!memberId) return setPhotos([]);
    const { data } = await supabase.from("member_photos").select("id, path").eq("member_id", memberId).order("created_at");
    const rows = data ?? [];
    if (!rows.length) return setPhotos([]);
    const { data: signed } = await supabase.storage.from("member-photos").createSignedUrls(rows.map((r) => r.path), 3600);
    setPhotos(rows.map((r, i) => ({ ...r, url: signed?.[i]?.signedUrl ?? null })));
  }
  useEffect(() => { load(); }, [memberId]);
  return { photos, reload: load };
}

function Viewer({ photos, index, onClose }: { photos: Photo[]; index: number; onClose: () => void }) {
  const [i, setI] = useState(index);
  const p = photos[i];
  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-background/95" role="dialog" aria-label="Photo">
      <div className="flex items-center justify-between p-3">
        <span className="text-sm text-secondary-foreground">{i + 1} / {photos.length}</span>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-card"><X className="h-5 w-5" /></button>
      </div>
      <div className="flex flex-1 items-center justify-center px-2">
        {p?.url && <img src={p.url} alt="" className="max-h-full max-w-full rounded-xl object-contain" />}
      </div>
      <div className="flex justify-between gap-3 p-4">
        <button type="button" disabled={i === 0} onClick={() => setI(i - 1)} className="min-h-11 flex-1 rounded-xl bg-card font-semibold disabled:opacity-40">Previous</button>
        <button type="button" disabled={i >= photos.length - 1} onClick={() => setI(i + 1)} className="min-h-11 flex-1 rounded-xl bg-card font-semibold disabled:opacity-40">Next</button>
      </div>
    </div>
  );
}

export function PhotoGallery({ memberId, editable = false }: { memberId: string | null | undefined; editable?: boolean }) {
  const { photos, reload } = useGallery(memberId);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function add(files: FileList | null) {
    if (!files || !memberId) return;
    setErr(null);
    const room = GALLERY_MAX - photos.length;
    const list = Array.from(files).slice(0, room);
    if (files.length > room) setErr(`Only ${GALLERY_MAX} photos allowed. Extra ones were skipped.`);
    setBusy(true);
    for (const f of list) {
      if (!f.type.startsWith("image/") || f.size > 10 * 1024 * 1024) { setErr("Some files skipped (photos only, 10 MB max)."); continue; }
      const ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `${memberId}/gallery-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await supabase.storage.from("member-photos").upload(path, f, { contentType: f.type });
      if (up.error) { setErr("Upload failed. Try again."); continue; }
      const ins = await supabase.from("member_photos").insert({ member_id: memberId, path });
      if (ins.error) { await supabase.storage.from("member-photos").remove([path]); setErr(/full/i.test(ins.error.message) ? `Gallery is full (${GALLERY_MAX} max).` : "Couldn't save photo."); }
    }
    setBusy(false);
    reload();
  }

  async function remove(p: Photo) {
    await supabase.from("member_photos").delete().eq("id", p.id);
    await supabase.storage.from("member-photos").remove([p.path]);
    reload();
  }

  if (!editable && photos.length === 0) return null;
  return (
    <div className="mt-6">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold">Photos</h2>
        <span className="text-sm text-secondary-foreground">{photos.length}/{GALLERY_MAX}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {photos.map((p, i) => (
          <div key={p.id} className="relative aspect-square overflow-hidden rounded-xl bg-card">
            <button type="button" onClick={() => setOpen(i)} className="h-full w-full" aria-label={`Open photo ${i + 1}`}>
              {p.url && <img src={p.url} alt="" className="h-full w-full object-cover" />}
            </button>
            {editable && (
              <button type="button" onClick={() => remove(p)} aria-label="Delete photo" className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full bg-background/80">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        {editable && photos.length < GALLERY_MAX && (
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border text-secondary-foreground">
            <Plus className="h-6 w-6" />
            <span className="text-sm">{busy ? "Uploading..." : "Add photos"}</span>
            <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          </label>
        )}
      </div>
      {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
      {open !== null && <Viewer photos={photos} index={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
