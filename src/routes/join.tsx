import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { MailCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { FormError, PrimaryButton, TextInput } from "@/components/lobby/ui";
import { cn } from "@/lib/utils";
import { ageOn } from "@/lib/age";
import { GENDERS, LOOKING_TO_MEET, HERE_FOR_CHOICES } from "@/lib/body-type";
import { checkUsername } from "@/lib/username.functions";
import { useServerFn } from "@tanstack/react-start";
import { signupSchema } from "@/lib/signup-policy";
import { signupWithNetwork } from "@/lib/signup.functions";

const searchSchema = z.object({ mode: z.enum(["signup", "login"]).optional() });

export const Route = createFileRoute("/join")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Join Apex Chat Date" },
      { name: "description", content: "Create your Apex Chat Date account or log in. Adults 18+ only." },
      { property: "og:title", content: "Join Apex Chat Date" },
      { property: "og:description", content: "Create your Apex Chat Date account or log in. Adults 18+ only." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JoinPage,
});

function JoinPage() {
  const { mode = "signup" } = Route.useSearch();
  const navigate = useNavigate();
  const { session, member, ready } = useAuth();

  useEffect(() => {
    if (ready && session && member) navigate({ to: member.verified ? "/rooms" : "/verify", replace: true });
  }, [ready, session, member, navigate]);

  return (
    <section className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      <h1 className="text-4xl font-bold">{mode === "login" ? "Welcome back" : "Join Apex Chat Date"}</h1>
      <p className="mt-3 text-secondary-foreground">
        {mode === "login" ? "Log in to get back to your rooms." : "Real people, real rooms. Adults 18+ only."}
      </p>
      <div className="mt-8 grid grid-cols-2 rounded-2xl border border-border bg-surface-2 p-1" role="tablist">
        {(["signup", "login"] as const).map((m) => (
          <Link
            key={m}
            to="/join"
            search={{ mode: m }}
            role="tab"
            aria-selected={mode === m}
            className={cn(
              "flex min-h-11 items-center justify-center rounded-xl text-sm font-medium",
              mode === m ? "bg-card text-foreground" : "text-muted-foreground",
            )}
          >
            {m === "signup" ? "Sign up" : "Log in"}
          </Link>
        ))}
      </div>
      <div className="mt-6">{mode === "login" ? <LoginForm /> : <SignupForm />}</div>
    </section>
  );
}

function SignupForm() {
  const signup = useServerFn(signupWithNetwork);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState("");
  const [lookingToMeet, setLookingToMeet] = useState("");
  const [hereFor, setHereFor] = useState("");
  const [adult, setAdult] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = signupSchema.safeParse({ username, email, password, birthDate, firstName, lastName });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your details");
    const years = ageOn(parsed.data.birthDate);
    if (Number.isNaN(years) || years > 120) return setError("Please enter a real birth date.");
    if (years < 18) return setError("You must be 18 or older to join.");
    if (!adult) return setError("You must be 18 or older to join.");
    setBusy(true);
    setSuggestions([]);
    try {
      const check = await checkUsername({ data: { username: parsed.data.username } });
      if (!check.available) {
        setBusy(false);
        setSuggestions(check.suggestions);
        return setError(`"${parsed.data.username}" is taken. Pick another or tap one below.`);
      }
    } catch { /* fall through; server still keeps names unique */ }
    try {
      const result = await signup({ data: { ...parsed.data, gender, lookingToMeet, hereFor } });
      if (!result.ok) return setError(result.message);
      setSentTo(parsed.data.email);
    } catch { setError("Couldn't complete signup. Please try again."); }
    finally { setBusy(false); }
  }

  if (sentTo) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6">
        <MailCheck className="h-8 w-8 text-success" aria-hidden />
        <h2 className="mt-3 text-xl font-semibold">Check your email</h2>
        <p className="mt-2 text-secondary-foreground">
          We sent a link to <span className="text-foreground">{sentTo}</span>. Tap it to confirm your email and start
          verification.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <TextInput id="username" label="Username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <TextInput id="first_name" label="First name" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        <TextInput id="last_name" label="Last name" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
      </div>
      <p className="-mt-2 text-sm text-muted-foreground">Only your first name shows on your profile.</p>
      <TextInput id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <TextInput id="birthdate" label="Birth date (must match your ID)" type="date" autoComplete="bday" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
      <label className="block">
        <span className="mb-1.5 block text-sm text-secondary-foreground">I am a</span>
        <select id="gender" value={gender} onChange={(e) => setGender(e.target.value)}
          className="min-h-12 w-full rounded-xl border border-border bg-card px-4 text-base focus:border-primary focus:outline-none">
          <option value="">Prefer not to say</option>
          {GENDERS.map((g) => <option key={g.v} value={g.v}>{g.label}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm text-secondary-foreground">I am looking for</span>
        <select id="looking_to_meet" value={lookingToMeet} onChange={(e) => setLookingToMeet(e.target.value)}
          className="min-h-12 w-full rounded-xl border border-border bg-card px-4 text-base focus:border-primary focus:outline-none">
          <option value="">Prefer not to say</option>
          {LOOKING_TO_MEET.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm text-secondary-foreground">I'm here for</span>
        <select id="here_for" value={hereFor} onChange={(e) => setHereFor(e.target.value)}
          className="min-h-12 w-full rounded-xl border border-border bg-card px-4 text-base focus:border-primary focus:outline-none">
          <option value="">Just chatting for now</option>
          {HERE_FOR_CHOICES.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
        </select>
      </label>
      <TextInput id="password" label="Password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <label className="flex min-h-11 items-start gap-3 text-sm text-secondary-foreground">
        <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5 h-6 w-6 shrink-0 accent-primary" />
        <span>I'm 18 or older and agree to the <Link to="/rules" className="text-primary underline">community rules</Link>.</span>
      </label>
      <FormError>{error}</FormError>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Available usernames">
          {suggestions.map((s) => (
            <button key={s} type="button" onClick={() => { setUsername(s); setSuggestions([]); setError(null); }}
              className="min-h-11 rounded-full border border-primary px-4 text-sm text-primary">{s}</button>
          ))}
        </div>
      )}
      <PrimaryButton type="submit" disabled={busy}>{busy ? "Creating account..." : "Create account"}</PrimaryButton>
    </form>
  );
}

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(error.message === "Email not confirmed" ? "Please confirm your email first. Check your inbox." : "That email and password don't match.");
    // redirect happens once the session loads
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <TextInput id="login-email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <TextInput id="login-password" label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <FormError>{error}</FormError>
      <PrimaryButton type="submit" disabled={busy}>{busy ? "Logging in..." : "Log in"}</PrimaryButton>
      <p className="text-center text-sm text-secondary-foreground">Locked out or need help? <Link to="/support" search={{ topic: "Account locked" }} className="inline-flex min-h-11 items-center text-primary underline">Contact support</Link></p>
    </form>
  );
}
