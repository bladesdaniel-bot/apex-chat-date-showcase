import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

const SECTIONS = [
  { title: "Real 18+ verification", body: "Every member is personally reviewed by our team with a government ID and a camera selfie. Your ID and selfie stay in private storage. Other members never see them." },
  { title: "Scam shield on every message", body: "Room messages, first messages and private chats are scanned before they post. Money talk like gift cards, crypto or payment apps is held for review." },
  { title: "Contact info waits 3 days", body: "Phone numbers, emails, links and other apps stay locked until you've chatted for 3 days. If someone pushes to move off Apex Chat Date, you get a warning." },
  { title: "Your location stays private", body: "Others see only your city and state, or just your state. Distance shows in whole miles. Your exact spot is never shared." },
  { title: "Block and report anywhere", body: "Tap Report or Block on any message or profile. Blocking is silent: the other person is not told, and you won't see each other again." },
  { title: "Real people reviewing", body: "Our safety team reviews reports, held messages and flagged accounts. Accounts with high-risk flags go on hold until they verify again." },
];

const TIPS = [
  "Never send money, gift cards or crypto to someone you met online.",
  "Meet in a public place and tell a friend where you're going.",
  "Keep chats on Apex Chat Date until you trust someone.",
  "If something feels off, report it. You can stay anonymous.",
];

export const Route = createFileRoute("/safety")({
  head: () => ({
    meta: [
      { title: "Safety center | Apex Chat Date" },
      { name: "description", content: "How Apex Chat Date keeps members safe: ID verification, scam shield, private locations and real moderators." },
      { property: "og:title", content: "Safety center | Apex Chat Date" },
      { property: "og:description", content: "How Apex Chat Date keeps members safe: ID verification, scam shield, private locations and real moderators." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SafetyPage,
});

function SafetyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">Safety center</h1>
      <p className="mt-2 text-secondary-foreground">How we keep Apex Chat Date safe, and what you can do too.</p>

      <div className="mt-6 rounded-2xl border border-destructive bg-card p-5">
        <h2 className="font-display text-lg font-semibold text-foreground">In danger right now?</h2>
        <p className="mt-1 text-secondary-foreground">Call 911 or your local emergency number first. Then tell us through Help & Support.</p>
      </div>

<div className="mt-6 rounded-2xl border-2 border-primary bg-card p-5">
        <h2 className="font-display text-lg font-bold text-foreground">No background checks</h2>
        <p className="mt-1 font-semibold text-foreground">Apex Chat Date does not run criminal background checks on members.</p>
        <p className="mt-1 text-secondary-foreground">A Verified check means we confirmed age (18+) and that the ID matches the selfie. It is not a safety or criminal screening. Use caution, meet in public and never send money.</p>
      </div>

      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        {SECTIONS.map((s) => (
          <li key={s.title} className="flex gap-4 rounded-2xl border border-border bg-card p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-primary">
              <ShieldCheck className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-display font-semibold text-foreground">{s.title}</h2>
              <p className="mt-1 text-sm text-secondary-foreground">{s.body}</p>
            </div>
          </li>
        ))}
      </ul>

      <section className="mt-8 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-xl font-semibold text-foreground">Safety tips</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-secondary-foreground">
          {TIPS.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/support" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground">Contact support</Link>
        <Link to="/rules" className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 text-foreground">Community rules</Link>
        <Link to="/privacy" className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 text-foreground">Privacy</Link>
      </div>
    </main>
  );
}
