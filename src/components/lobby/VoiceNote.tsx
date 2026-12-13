import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Mic, Pause, Play, Send, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getVoiceUrl } from "@/lib/voice.functions";
import { cn } from "@/lib/utils";

const MAX = 60;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Mic button: tap to record (up to 60s), then send or trash. Uploads to the member's own folder. */
export function VoiceRecorder({ userId, disabled, onSend }: { userId: string | undefined; disabled?: boolean; onSend: (path: string, seconds: number) => Promise<void> }) {
  const [state, setState] = useState<"idle" | "rec" | "busy">("idle");
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const start = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const discard = useRef(false);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); rec.current?.stream.getTracks().forEach((t) => t.stop()); }, []);

  async function begin() {
    setErr(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setErr("Voice notes don't work in this browser.");
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return setErr("Allow the microphone to send a voice note."); }
    const type = ["audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
    const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    chunks.current = []; discard.current = false;
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    r.onstop = () => void finish(r.mimeType || "audio/webm");
    rec.current = r; r.start(); start.current = Date.now(); setSecs(0); setState("rec");
    timer.current = setInterval(() => {
      const s = (Date.now() - start.current) / 1000;
      setSecs(s);
      if (s >= MAX) stop(false);
    }, 200);
  }

  function stop(trash: boolean) {
    discard.current = trash;
    if (timer.current) clearInterval(timer.current);
    if (rec.current?.state === "recording") rec.current.stop();
    rec.current?.stream.getTracks().forEach((t) => t.stop());
  }

  async function finish(mime: string) {
    const seconds = Math.min(MAX, Math.max(1, Math.round((Date.now() - start.current) / 1000)));
    if (discard.current || !userId) return setState("idle");
    setState("busy");
    const ext = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("voice-notes").upload(path, new Blob(chunks.current, { type: mime }), { contentType: mime.split(";")[0] });
    if (error) { setErr("Voice note didn't upload. Try again."); return setState("idle"); }
    try { await onSend(path, seconds); } catch { setErr("Voice note didn't send. Try again."); }
    setState("idle");
  }

  if (state === "rec") {
    return (
      <div className="flex min-h-12 flex-1 items-center gap-3 rounded-xl border border-romance bg-card px-2">
        <button type="button" onClick={() => stop(true)} aria-label="Delete recording" className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground"><Trash2 className="h-5 w-5" /></button>
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-romance" aria-hidden />
        <span className="flex-1 font-semibold tabular-nums">{fmt(secs)} <span className="text-sm font-normal text-muted-foreground">/ 1:00</span></span>
        <button type="button" onClick={() => stop(false)} aria-label="Send voice note" className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Send className="h-5 w-5" /></button>
      </div>
    );
  }
  return (
    <>
      <button type="button" onClick={() => void begin()} disabled={disabled || state === "busy" || !userId} aria-label="Record a voice note"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border disabled:opacity-50">
        <Mic className={cn("h-5 w-5", state === "busy" && "animate-pulse")} />
      </button>
      {err && <span role="alert" className="sr-only">{err}</span>}
      {err && <ErrToast msg={err} onDone={() => setErr(null)} />}
    </>
  );
}

function ErrToast({ msg, onDone }: { msg: string; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 4000); return () => clearTimeout(t); }, [onDone]);
  return <div className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm rounded-xl bg-card px-4 py-3 text-sm shadow-lg">{msg}</div>;
}

/** Play button for a voice note. Fetches a short-lived link only when tapped. */
export function VoicePlayer({ kind, id, seconds, mine }: { kind: "room" | "dm"; id: string; seconds: number | null; mine?: boolean }) {
  const getUrl = useServerFn(getVoiceUrl);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [failed, setFailed] = useState(false);
  const total = seconds ?? 0;

  useEffect(() => () => audio.current?.pause(), []);

  async function toggle() {
    if (audio.current && playing) { audio.current.pause(); return; }
    if (!audio.current) {
      const r = await getUrl({ data: { kind, id } }).catch(() => ({ url: null }));
      if (!r.url) return setFailed(true);
      const a = new Audio(r.url);
      a.ontimeupdate = () => setPos(a.currentTime);
      a.onplay = () => setPlaying(true);
      a.onpause = () => setPlaying(false);
      a.onended = () => { setPlaying(false); setPos(0); };
      audio.current = a;
    }
    void audio.current.play().catch(() => setFailed(true));
  }

  const pct = total ? Math.min(100, (pos / total) * 100) : 0;
  return (
    <div className="flex min-w-[12rem] items-center gap-3">
      <button type="button" onClick={() => void toggle()} aria-label={playing ? "Pause voice note" : "Play voice note"}
        className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", mine ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground")}>
        {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
      </button>
      <div className="flex-1">
        <div className={cn("h-1.5 overflow-hidden rounded-full", mine ? "bg-primary-foreground/30" : "bg-surface-2")}>
          <div className={cn("h-full", mine ? "bg-primary-foreground" : "bg-primary")} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1 text-xs opacity-80">{failed ? "Can't play this note" : `Voice note · ${fmt(playing || pos ? pos : total)}`}</p>
      </div>
    </div>
  );
}
