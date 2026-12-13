import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Camera, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { FormError, GhostButton } from "@/components/lobby/ui";
import { checkFace, loadFaceCheck } from "@/lib/face-check";
import { saveVerifiedSelfie } from "@/lib/selfie.functions";
import { cn } from "@/lib/utils";

/** Phones, tablets and iPads: true. Computers: false. */
export function isPhone() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** Shrinks a photo to at most 1280px and re-saves it as JPEG (also drops hidden location data). */
export function toJpeg(source: HTMLImageElement | HTMLCanvasElement): Promise<Blob | null> {
  const w = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const h = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const scale = Math.min(1, 1280 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d")?.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}

/**
 * Takes the member's verified selfie.
 * Phones: front camera only (no gallery). Computers: webcam, or choose a file if no working camera is found.
 * Every photo must pass the face check (exactly one clear face), then the server files it as the verified selfie.
 */
export function SelfieCapture({ onSaved, onBusyChange }: { onSaved?: () => void; onBusyChange?: (busy: boolean) => void }) {
  const { member, refresh } = useAuth();
  const save = useServerFn(saveVerifiedSelfie);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [mode, setMode] = useState<"starting" | "phone" | "webcam" | "file" | "blocked">("starting");
  const [cameraOn, setCameraOn] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusyState] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setBusy = useCallback((b: string | null) => { setBusyState(b); onBusyChange?.(!!b); }, [onBusyChange]);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  const startWebcam = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) return setMode("file");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
      streamRef.current = stream;
      setCameraOn(true);
      setMode("webcam");
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      // Camera exists but access was refused: ask them to allow it. Otherwise there's no working camera: let them pick a file.
      setMode(name === "NotAllowedError" || name === "SecurityError" ? "blocked" : "file");
    }
  }, []);

  useEffect(() => {
    void loadFaceCheck().catch(() => {}); // start loading the face check right away
    if (isPhone()) { setMode("phone"); return; }
    void startWebcam();
    return stop;
  }, [startWebcam, stop]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  useEffect(() => {
    const v = videoRef.current;
    const stream = streamRef.current;
    if (!cameraOn || !v || !stream) return;
    v.srcObject = stream;
    const play = () => { void v.play().catch(() => {}); };
    v.onloadedmetadata = play;
    play();
  }, [cameraOn, preview]);

  async function keep(source: HTMLImageElement | HTMLCanvasElement) {
    if (!member) return;
    setError(null);
    try {
      setBusy("Checking your photo...");
      const result = await checkFace(source);
      if (!result.ok) { setBusy(null); return setError(result.message); }
      setBusy("Saving...");
      const blob = await toJpeg(source);
      if (!blob) { setBusy(null); return setError("Couldn't read that photo. Try again."); }
      const uploadPath = `${member.id}/selfie-upload-${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage.from("member-photos").upload(uploadPath, blob, { contentType: "image/jpeg" });
      if (upErr) { setBusy(null); return setError("Upload failed. Try again."); }
      await save({ data: { uploadPath } });
      setPreview(URL.createObjectURL(blob));
      stop();
      await refresh();
      setBusy(null);
      onSaved?.();
    } catch (e) {
      setBusy(null);
      setError(e instanceof Error && e.message ? e.message : "We couldn't save your selfie. Check your connection and try again.");
    }
  }

  async function pickFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose a photo.");
    if (file.size > 25 * 1024 * 1024) return setError("That photo is too large.");
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      await keep(img);
    } catch {
      setError("Couldn't open that photo. Try another one.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function capture() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return setError("Camera is still starting. Try again in a second.");
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    void keep(canvas);
  }

  function retake() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    if (mode === "webcam") void startWebcam();
  }

  const circle = "mx-auto flex h-48 w-48 flex-col items-center justify-center gap-2 overflow-hidden rounded-full border-2 border-dashed border-romance bg-card text-center";
  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => { void pickFile(e.target.files?.[0]); e.target.value = ""; };

  return (
    <div className="space-y-4">
      {preview ? (
        <div className={circle}><img src={preview} alt="Your verified selfie" className="h-full w-full object-cover object-top" /></div>
      ) : mode === "webcam" && cameraOn ? (
        <div className={circle}>
          <video ref={videoRef} playsInline muted className="h-full w-full -scale-x-100 object-cover" aria-label="Camera preview" />
        </div>
      ) : mode === "phone" || mode === "file" ? (
        <label className={cn(circle, "cursor-pointer")} aria-label={mode === "phone" ? "Take selfie" : "Choose a photo of yourself"}>
          <Camera className="h-10 w-10 text-primary" aria-hidden />
          <span className="px-4 text-sm font-medium">{busy ?? (mode === "phone" ? "Tap to take your selfie" : "Tap to choose a photo")}</span>
          {mode === "phone" ? (
            <input type="file" accept="image/*" capture="user" className="sr-only" disabled={!!busy} onChange={onFile} />
          ) : (
            <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={onFile} />
          )}
        </label>
      ) : (
        <div className={circle}>
          <Camera className="h-10 w-10 text-primary" aria-hidden />
          <span className="px-4 text-sm font-medium">{mode === "blocked" ? "Camera blocked" : "Starting camera..."}</span>
        </div>
      )}

      {mode === "webcam" && !preview && cameraOn && <GhostButton onClick={capture} disabled={!!busy}>{busy ?? "Take selfie"}</GhostButton>}
      {preview && <GhostButton onClick={retake} disabled={!!busy}><RotateCcw className="mr-2 h-4 w-4" /> Retake</GhostButton>}
      {mode === "blocked" && (
        <>
          <p className="text-center text-sm text-secondary-foreground">Allow camera access for this site in your browser settings, then try again.</p>
          <GhostButton onClick={() => void startWebcam()}>Try again</GhostButton>
        </>
      )}
      <p className="text-center text-sm text-muted-foreground">
        {mode === "file"
          ? "No camera found, so choose a recent photo of just you, face clearly visible."
          : "Just you, face clearly visible, in good light."}{" "}
        This stays on your profile as your verified selfie.
      </p>
      <FormError>{error}</FormError>
    </div>
  );
}
