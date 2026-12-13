import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Check, ChevronLeft, Clock, IdCard, Lock, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { getMyBirthDate, getPhoneOnFile, savePhoneOnFile, submitVerification } from "@/lib/verification.functions";
import { FormError, GhostButton, PrimaryButton, TextInput } from "@/components/lobby/ui";
import { VerifiedBadge } from "@/components/lobby/VerifiedBadge";
import { cn } from "@/lib/utils";
import { SignupLocationStep } from "@/components/lobby/SignupLocationStep";
import { activeVerificationSteps } from "@/lib/verification-steps";
import { SelfieCapture } from "@/components/lobby/SelfieCapture";

export const Route = createFileRoute("/verify")({
  head: () => ({
    meta: [
      { title: "Verify you're 18+ | Apex Chat Date" },
      { name: "description", content: "Confirm your email and phone, set your location, then submit your ID and selfie to join Apex Chat Date." },
      { property: "og:title", content: "Verify you're 18+ | Apex Chat Date" },
      { property: "og:description", content: "Everyone on Apex Chat Date is an adult reviewed by our team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VerifyPage,
});

const BUCKET = "verification-docs";
type Latest = { status: "pending" | "approved" | "rejected" } | null;


function VerifyPage() {
  const { ready, session, member, refresh, idRequired } = useAuth();
  const [latest, setLatest] = useState<Latest | undefined>(undefined);

  const loadLatest = useCallback(async () => {
    if (!session) return setLatest(null);
    const { data } = await supabase
      .from("verifications")
      .select("status")
      .eq("member_id", session.user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setLatest((data as Latest) ?? null);
  }, [session]);

  useEffect(() => {
    if (ready) void loadLatest();
  }, [ready, loadLatest]);

  if (!ready || (session && latest === undefined)) {
    return <Shell><p className="text-muted-foreground">Loading...</p></Shell>;
  }
  if (!session) {
    return (
      <Shell>
        <h1 className="text-4xl font-bold">Verify you're 18+</h1>
        <p className="mt-3 text-secondary-foreground">Create an account or log in first.</p>
        <Link to="/join" className="mt-8 flex min-h-12 items-center justify-center rounded-2xl bg-primary font-semibold text-primary-foreground">
          Sign up or log in
        </Link>
      </Shell>
    );
  }
  if (member?.verified || (!idRequired && member?.photo_path && latest?.status !== "rejected")) {
    return (
      <Shell>
        <VerifiedBadge className="[&_svg]:h-10 [&_svg]:w-10" />
        <h1 className="mt-4 text-4xl font-bold">{member?.verified ? "You're verified" : "You're in"}</h1>
        <p className="mt-3 text-secondary-foreground">{member?.verified ? "Your blue check shows on your profile. Come say hi." : "Your profile is ready. Come say hi."}</p>
        <Link to="/rooms" className="mt-8 flex min-h-12 items-center justify-center rounded-2xl bg-primary font-semibold text-primary-foreground">
          Go to rooms
        </Link>
      </Shell>
    );
  }
  if (latest?.status === "pending") return <InReview />;
  return <Wizard idRequired={idRequired} rejected={latest?.status === "rejected"} onSubmitted={async () => { await loadLatest(); await refresh(); }} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <section className="mx-auto w-full max-w-lg px-4 py-8 sm:py-12">{children}</section>;
}

export function InReview() {
  return (
    <Shell>
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-primary">
          <Clock className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="mt-5 text-3xl font-bold">You're in. Review pending.</h1>
        <p className="mt-3 text-secondary-foreground">Go ahead and chat. Your Verified badge shows once our team approves your ID, usually within 24 hours. If it isn't approved, the account is banned.</p>
        <p className="mt-6 flex gap-3 text-sm text-secondary-foreground">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
          Only Apex Chat Date's owner can see your ID and selfie. Other members just see your Verified badge.
        </p>
      </div>
      <Link to="/rooms" className="mt-6 flex min-h-12 items-center justify-center rounded-2xl bg-primary font-semibold text-primary-foreground">
        Go to rooms
      </Link>
      <Link to="/support" className="mt-4 flex min-h-11 items-center justify-center text-sm text-secondary-foreground underline">
        Need help? Contact support
      </Link>
    </Shell>
  );
}

function Wizard({ idRequired, rejected, onSubmitted }: { idRequired: boolean; rejected: boolean; onSubmitted: () => Promise<void> }) {
  const steps = activeVerificationSteps(idRequired);
  const [step, setStep] = useState(0); // 0 = intro, then one number per step
  const key = steps[step - 1]?.key;
  const next = () => setStep((s) => s + 1);
  const [consent, setConsent] = useState(false);
  const [idPath, setIdPath] = useState<string | null>(null);
  const [selfiePath, setSelfiePath] = useState<string | null>(null);

  return (
    <Shell>
      <button
        type="button"
        onClick={() => setStep((s) => Math.max(0, s - 1))}
        aria-label="Back"
        className={cn("mb-6 flex h-11 w-16 items-center justify-center rounded-full bg-card", step === 0 && "invisible")}
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      {step === 0 && (
        <>
          <h1 className="text-4xl font-bold sm:text-5xl">{idRequired ? "Verify you're 18+" : "Set up your profile"}</h1>
          <p className="mt-4 text-lg text-secondary-foreground">
            Everyone on Apex Chat Date is an adult reviewed by our team. It takes about two minutes to submit, and helps keep bots, scammers and
            minors out.
          </p>
          {rejected && (
            <FormError>We couldn't verify your last try. Please send a clear ID photo and selfie again.</FormError>
          )}
          <ol className="mt-6 space-y-3">
            {steps.map((s, i) => (
              <StepCard key={s.title} n={i + 1} title={s.title} body={s.body} />
            ))}
          </ol>
          {idRequired && (<>
          <p className="mt-6 flex gap-3 text-secondary-foreground">
            <Lock className="mt-1 h-5 w-5 shrink-0 text-success" aria-hidden />
            Apex Chat Date's owner reviews your ID and selfie by hand, usually within 24 hours. They're stored privately with your
            account, and only the owner can unlock them. Other members just see your Verified badge.
          </p>
          <p className="mt-6 rounded-xl border-2 border-primary bg-card p-4 font-semibold text-foreground">
            Apex Chat Date verifies age and photo ID to confirm you are real. Apex Chat Date does not run criminal background checks on members.
          </p>
          <label className="mt-6 flex items-start gap-3 text-secondary-foreground">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-7 w-7 shrink-0 accent-primary"
              required
            />
            <span>
              I agree to Apex Chat Date collecting and storing my ID photo and selfie so a member of our team can review them and verify my identity.{" "}
              <Link to="/privacy" className="text-primary underline">How long we keep it</Link>
            </span>
          </label>
          </>)}
          <PrimaryButton className="mt-6" disabled={idRequired && !consent} onClick={() => setStep(1)}>
            {idRequired ? "Start verification" : "Get started"}
          </PrimaryButton>
          <Link to="/rules" className="mt-4 flex min-h-11 items-center justify-center text-secondary-foreground underline">
            Read our community rules
          </Link>
        </>
      )}

      {step > 0 && <Progress step={step} steps={steps} />}
      {key === "contact" && <ContactStep onDone={next} />}
      {key === "location" && <SignupLocationStep onDone={next} />}
      {key === "photo" && <PhotoStep onDone={next} />}
      {key === "id" && <IdStep onDone={(p) => { setIdPath(p); next(); }} />}
      {key === "selfie" && <SelfieStep onDone={(p) => { setSelfiePath(p); next(); }} />}
      {key === "rules" && idRequired && idPath && selfiePath && (
        <RulesStep idPath={idPath} selfiePath={selfiePath} consent={consent} onSubmitted={onSubmitted} />
      )}
      {key === "rules" && !idRequired && <RulesOnlyStep onDone={onSubmitted} />}
    </Shell>
  );
}

function StepCard({ n, title, body, done }: { n: number; title: string; body: string; done?: boolean }) {
  return (
    <li className="flex gap-4 rounded-2xl border border-border bg-card p-5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2 font-display text-lg font-bold text-primary">
        {done ? <Check className="h-5 w-5 text-success" /> : n}
      </span>
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-muted-foreground">{body}</p>
      </div>
    </li>
  );
}

function Progress({ step, steps }: { step: number; steps: ReturnType<typeof activeVerificationSteps> }) {
  return (
    <div className="mb-6">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Step {step} of {steps.length}</p>
      <div className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-hidden>
        {steps.map((s, index) => (
          <span key={s.key} className={cn("h-1.5 rounded-full", index < step ? "bg-primary" : "bg-border")} />
        ))}
      </div>
      <h1 className="mt-5 text-3xl font-bold">{steps[step - 1]?.title}</h1>
      <p className="mt-2 text-secondary-foreground">{steps[step - 1]?.body}</p>
    </div>
  );
}

function ContactStep({ onDone }: { onDone: () => void }) {
  const { user } = useAuth();
  const savePhone = useServerFn(savePhoneOnFile);
  const loadPhone = useServerFn(getPhoneOnFile);
  const [phone, setPhone] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailOk = !!user?.email_confirmed_at;

  useEffect(() => {
    waitForSession().then(() => loadPhone()).then((r) => setSaved(r.phone)).catch(() => {});
  }, [loadPhone]);

  async function onSave() {
    setError(null);
    const normalized = phone.replace(/[^\d+]/g, "");
    const e164 = normalized.startsWith("+") ? normalized : normalized.length === 10 ? `+1${normalized}` : `+${normalized}`;
    if (!/^\+\d{10,15}$/.test(e164)) return setError("Enter your mobile number with your country code, like +1 775 555 0123 or +234 803 123 4567.");
    setBusy(true);
    try {
      const r = await withSessionRetry(() => savePhone({ data: { phone: e164 } }));
      setSaved(r.phone);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(
        isAuthError(e)
          ? "You got signed out. Log in again, then save your number."
          : msg || "We couldn't save your phone number.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Row ok={emailOk} label="Email" value={user?.email ?? ""} note={emailOk ? "Confirmed" : "Check your inbox for the link"} />
      {saved ? (
        <>
          <Row ok label="Phone" value={saved} note="On file" />
          <button type="button" onClick={() => { setPhone(""); setSaved(null); }} className="min-h-11 w-full text-sm text-secondary-foreground underline">
            Change number
          </button>
        </>
      ) : (
        <>
          <TextInput id="phone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" placeholder="+1 775 555 0123" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <GhostButton onClick={onSave} disabled={busy}>{busy ? "Saving..." : "Save phone number"}</GhostButton>
        </>
      )}
      <FormError>{error}</FormError>
      <PrimaryButton disabled={!emailOk || !saved} onClick={onDone}>Continue</PrimaryButton>
    </div>
  );
}

// Links opened from email apps can land here while the login is still being set up.
// Wait briefly for it so the first tap never goes out without the login attached.
async function waitForSession(timeoutMs = 6000) {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;
  return new Promise<import("@supabase/supabase-js").Session | null>((resolve) => {
    const timer = setTimeout(() => { sub.subscription.unsubscribe(); resolve(null); }, timeoutMs);
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      if (s) { clearTimeout(timer); sub.subscription.unsubscribe(); resolve(s); }
    });
  });
}

function isAuthError(e: unknown) {
  const text = e instanceof Error ? e.message : e instanceof Response ? String(e.status) : String(e ?? "");
  return /unauthori[sz]ed|401|authorization header|jwt/i.test(text);
}

async function withSessionRetry<T>(fn: () => Promise<T>): Promise<T> {
  await waitForSession();
  try {
    return await fn();
  } catch (e) {
    if (!isAuthError(e)) throw e;
    await supabase.auth.refreshSession().catch(() => undefined);
    await waitForSession();
    return fn();
  }
}

function Row({ ok, label, value, note }: { ok: boolean; label: string; value: string; note: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4">
      <span className={cn("flex h-10 w-10 items-center justify-center rounded-full bg-surface-2", ok ? "text-success" : "text-muted-foreground")}>
        <Check className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="truncate font-medium">{value}</p>
        <p className={cn("text-sm", ok ? "text-success" : "text-primary")}>{note}</p>
      </div>
    </div>
  );
}

async function uploadPrivate(uid: string, kind: "id" | "selfie", file: Blob, ext: string) {
  const path = `${uid}/${kind}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    upsert: false,
    contentType: file.type || "image/jpeg",
  });
  if (error) throw new Error("Upload failed. Please try again.");
  return path;
}

function IdStep({ onDone }: { onDone: (path: string) => void }) {
  const { session } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function pick(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("Please choose a photo.");
    if (f.size > 10 * 1024 * 1024) return setError("That photo is over 10 MB.");
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function next() {
    if (!file || !session) return;
    setBusy(true);
    try {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      onDone(await uploadPrivate(session.user.id, "id", file, ext));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <label className="flex min-h-48 cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-dashed border-border-strong bg-card p-4 text-center">
        {preview ? (
          <img src={preview} alt="Your ID" className="max-h-64 rounded-xl object-contain" />
        ) : (
          <>
            <IdCard className="h-10 w-10 text-primary" aria-hidden />
            <span className="font-medium">Take or upload a photo of your ID</span>
            <span className="text-sm text-muted-foreground">Driver's license, passport or state ID. All four corners in view.</span>
          </>
        )}
        <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      <FormError>{error}</FormError>
      <PrimaryButton disabled={!file || busy} onClick={next}>{busy ? "Uploading..." : "Continue"}</PrimaryButton>
    </div>
  );
}

function SelfieStep({ onDone }: { onDone: (path: string) => void }) {
  const { session } = useAuth();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [shot, setShot] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  useEffect(() => stop, [stop]);

  async function start() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      setCameraOn(true);
    } catch {
      setError("We couldn't open your camera. Allow camera access, or use your phone camera below.");
    }
  }

  useEffect(() => {
    const v = videoRef.current;
    const stream = streamRef.current;
    if (!cameraOn || !v || !stream) return;
    v.srcObject = stream;
    const play = () => { void v.play().catch(() => {}); };
    v.onloadedmetadata = play;
    play();
  }, [cameraOn]);

  function pickNative(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("Please choose a photo.");
    if (f.size > 10 * 1024 * 1024) return setError("That photo is over 10 MB.");
    stop();
    if (preview) URL.revokeObjectURL(preview);
    setShot(f);
    setPreview(URL.createObjectURL(f));
  }

  function capture() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return setError("Camera is still starting. Try again in a second.");
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    canvas.toBlob((b) => {
      if (!b) return;
      setShot(b);
      setPreview(URL.createObjectURL(b));
      stop();
    }, "image/jpeg", 0.9);
  }

  function retake() {
    if (preview) URL.revokeObjectURL(preview);
    setShot(null);
    setPreview(null);
    void start();
  }

  async function next() {
    if (!shot || !session) return;
    setBusy(true);
    try {
      onDone(await uploadPrivate(session.user.id, "selfie", shot, shot.type === "image/png" ? "png" : "jpg"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex aspect-[3/4] max-h-[60vh] w-full items-center justify-center overflow-hidden rounded-2xl border border-border bg-card">
        {preview ? (
          <img src={preview} alt="Your selfie" className="h-full w-full object-cover" />
        ) : cameraOn ? (
          <video ref={videoRef} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-3 p-6 text-center">
            <Camera className="h-10 w-10 text-primary" aria-hidden />
            <span className="font-medium">Look straight at the camera</span>
            <span className="text-sm text-muted-foreground">Good light, no hat or sunglasses.</span>
          </div>
        )}
      </div>
      <FormError>{error}</FormError>
      {!cameraOn && !shot && <GhostButton onClick={start}>Open camera</GhostButton>}
      {cameraOn && <PrimaryButton onClick={capture}>Take selfie</PrimaryButton>}
      {!shot && (
        <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-border px-4 text-sm font-medium text-muted-foreground">
          Or use your phone camera
          <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => pickNative(e.target.files?.[0])} />
        </label>
      )}
      {shot && (
        <>
          <GhostButton onClick={retake}><RotateCcw className="mr-2 h-4 w-4" /> Retake</GhostButton>
          <PrimaryButton disabled={busy} onClick={next}>{busy ? "Uploading..." : "Use this selfie"}</PrimaryButton>
        </>
      )}
    </div>
  );
}

function RulesStep({ idPath, selfiePath, consent, onSubmitted }: { idPath: string; selfiePath: string; consent: boolean; onSubmitted: () => Promise<void> }) {
  const submit = useServerFn(submitVerification);
  const [agree, setAgree] = useState(false);
  const [birthDate, setBirthDate] = useState("");
  const loadBirth = useServerFn(getMyBirthDate);
  useEffect(() => { loadBirth().then((r) => { if (r.birthDate) setBirthDate((b) => b || r.birthDate!); }).catch(() => {}); }, [loadBirth]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rules = ["Be kind. No harassment or hate.", "No selling, ads or asking for money.", "No nudity or sexual content in rooms.", "Be yourself. No fake profiles."];

  async function send() {
    if (!consent || !agree) return;
    if (!birthDate) return setError("Enter your birth date.");
    setBusy(true);
    setError(null);
    try {
      await withSessionRetry(() => submit({ data: { idPath, selfiePath, consent: true, rulesAccepted: true, birthDate } }));
      await onSubmitted();
    } catch (e) {
      setError((e as Error).message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="text-sm text-secondary-foreground">Your birth date (must match your ID)</span>
        <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-border bg-surface-2 px-4 text-foreground" />
      </label>
      <ul className="space-y-2">
        {rules.map((r) => (
          <li key={r} className="flex gap-3 rounded-2xl border border-border bg-card p-4">
            <Check className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden /> {r}
          </li>
        ))}
      </ul>
      <label className="flex items-start gap-3 text-secondary-foreground">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-7 w-7 shrink-0 accent-primary" />
        <span>I agree to the room rules.</span>
      </label>
      <FormError>{error}</FormError>
      <PrimaryButton disabled={!agree || !birthDate || busy} onClick={send}>{busy ? "Sending..." : "Submit and enter Apex Chat Date"}</PrimaryButton>
    </div>
  );
}

/** Sign-up photo step: the verified selfie (camera + face check). It also becomes their main photo until they pick another. */
function PhotoStep({ onDone }: { onDone: () => void }) {
  const { member } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-4">
      <SelfieCapture onBusyChange={setBusy} />
      <PrimaryButton disabled={!member?.selfie_path || busy} onClick={onDone}>Continue</PrimaryButton>
    </div>
  );
}

function RulesOnlyStep({ onDone }: { onDone: () => Promise<void> }) {
  const [agree, setAgree] = useState(false);
  const rules = ["Be kind. No harassment or hate.", "No selling, ads or asking for money.", "No nudity or sexual content in rooms.", "Be yourself. No fake profiles."];
  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {rules.map((r) => (
          <li key={r} className="flex gap-3 rounded-2xl border border-border bg-card p-4">
            <Check className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden /> {r}
          </li>
        ))}
      </ul>
      <label className="flex items-start gap-3 text-secondary-foreground">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-7 w-7 shrink-0 accent-primary" />
        <span>I agree to the room rules.</span>
      </label>
      <PrimaryButton disabled={!agree} onClick={() => void onDone()}>Enter Apex Chat Date</PrimaryButton>
    </div>
  );
}
