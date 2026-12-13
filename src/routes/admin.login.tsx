import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { FormError, PrimaryButton, TextInput } from "@/components/lobby/ui";
import { StaffBirthForm } from "@/components/lobby/StaffBirthForm";
import { adminSignIn, recordAdminSignIn, staffNeedsBirthDate } from "@/lib/admin.functions";
import { MIN_ADMIN_PASSWORD } from "@/lib/admin-lock";

export const Route = createFileRoute("/admin/login")({
  head: () => ({
    meta: [
      { title: "Admin login | Apex Chat Date" },
      { name: "description", content: "Staff sign in." },
      { property: "og:title", content: "Admin login | Apex Chat Date" },
      { property: "og:description", content: "Staff sign in." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLogin,
});

type Step = { kind: "password" } | { kind: "newpass" } | { kind: "birth" } | { kind: "enroll"; factorId: string; qr: string; secret: string } | { kind: "code"; factorId: string };

function AdminLogin() {
  const navigate = useNavigate();
  const signIn = useServerFn(adminSignIn);
  const record = useServerFn(recordAdminSignIn);
  const needsBirth = useServerFn(staffNeedsBirthDate);
  const [step, setStep] = useState<Step>({ kind: "password" });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [newPass, setNewPass] = useState("");
  const [newPass2, setNewPass2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Two-step code is turned off for now; staff sign in with email + password.
  }, [navigate]);

  async function toMfa() {
    const { data } = await supabase.auth.mfa.listFactors();
    const totp = data?.totp?.find((f) => f.status === "verified");
    if (totp) return setStep({ kind: "code", factorId: totp.id });
    for (const f of data?.all ?? []) if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data: en, error: enErr } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Apex Chat Date staff" });
    if (enErr || !en) return setError("Couldn't start authenticator setup. Try again.");
    setStep({ kind: "enroll", factorId: en.id, qr: en.totp.qr_code, secret: en.totp.secret });
  }

  async function onPassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_ADMIN_PASSWORD) return setError(`Staff passwords are at least ${MIN_ADMIN_PASSWORD} characters.`);
    setBusy(true);
    const r = await signIn({ data: { email, password } });
    if (!r.ok) {
      setBusy(false);
      return setError(r.message);
    }
    const { data: sess } = await supabase.auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token });
    if (sess.user?.user_metadata?.["must_change_password"]) {
      setBusy(false);
      return setStep({ kind: "newpass" });
    }
    await finish();
  }

  async function finish() {
    await record();
    const nb = await needsBirth().catch(() => ({ needs: false }));
    setBusy(false);
    if (nb.needs) return setStep({ kind: "birth" });
    navigate({ to: "/admin", replace: true });
  }

  async function onNewPass(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPass.length < MIN_ADMIN_PASSWORD) return setError(`Use at least ${MIN_ADMIN_PASSWORD} characters.`);
    if (newPass !== newPass2) return setError("Those passwords don't match.");
    if (newPass === password) return setError("Pick a new password, not the temporary one.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPass, current_password: password, data: { must_change_password: false } });
    if (error) {
      setBusy(false);
      return setError("Couldn't save your new password. Try again.");
    }
    await finish();
  }

  async function onCode(e: FormEvent) {
    e.preventDefault();
    if (step.kind !== "code" && step.kind !== "enroll") return;
    setError(null);
    setBusy(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: step.factorId, code: code.trim() });
    if (error) {
      setBusy(false);
      return setError("That code didn't work. Check your app and try again.");
    }
    await supabase.auth.refreshSession();
    await record();
    setBusy(false);
    navigate({ to: "/admin", replace: true });
  }

  return (
    <section className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-3xl font-bold">Staff login</h1>
      <p className="mt-2 text-secondary-foreground">For the Apex Chat Date team only.</p>

      {step.kind === "password" ? (
        <form onSubmit={onPassword} className="mt-6 space-y-4">
          <TextInput id="a-email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextInput id="a-pass" label={`Password (${MIN_ADMIN_PASSWORD}+ characters)`} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <FormError>{error}</FormError>
          <PrimaryButton type="submit" disabled={busy}>{busy ? "Checking..." : "Sign in"}</PrimaryButton>
        </form>
      ) : step.kind === "birth" ? (
        <StaffBirthForm onDone={() => navigate({ to: "/admin", replace: true })} />
      ) : step.kind === "newpass" ? (
        <form onSubmit={onNewPass} className="mt-6 space-y-4">
          <p className="rounded-2xl border border-border bg-card p-4 text-sm">You signed in with a temporary password. Please choose your own password now.</p>
          <TextInput id="a-new" label={`New password (${MIN_ADMIN_PASSWORD}+ characters)`} type="password" autoComplete="new-password" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
          <TextInput id="a-new2" label="Re-enter new password" type="password" autoComplete="new-password" value={newPass2} onChange={(e) => setNewPass2(e.target.value)} />
          <FormError>{error}</FormError>
          <PrimaryButton type="submit" disabled={busy}>{busy ? "Saving..." : "Save new password"}</PrimaryButton>
        </form>
      ) : (
        <form onSubmit={onCode} className="mt-6 space-y-4">
          {step.kind === "enroll" && (
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="font-semibold">Set up your authenticator app</p>
              <p className="mt-1 text-sm text-muted-foreground">Scan this with Google Authenticator, 1Password or Authy. You only do this once.</p>
              <img src={step.qr} alt="Authenticator setup code" className="mx-auto mt-4 h-44 w-44 rounded-xl bg-foreground p-2" />
              <p className="mt-3 break-all text-center text-xs text-muted-foreground">Or enter this key: {step.secret}</p>
            </div>
          )}
          <TextInput id="a-code" label="6-digit code from your authenticator app" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          <FormError>{error}</FormError>
          <PrimaryButton type="submit" disabled={busy || code.length !== 6}>{busy ? "Checking..." : "Sign in"}</PrimaryButton>
        </form>
      )}

      <p className="mt-6 flex gap-2 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
        5 wrong tries locks this login for 30 minutes. You're signed out after 30 minutes idle. Every sign-in is logged.
      </p>
    </section>
  );
}
