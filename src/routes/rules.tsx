import { createFileRoute, Link } from "@tanstack/react-router";

const RULES = [
  { title: "Adults 18+ only", body: "Every member is personally reviewed with a real ID and selfie. Zero tolerance for anyone under 18, or anyone making an account for a minor." },
  { title: "Be real", body: "No fake profiles, stock photos, catfishing, impersonation or bots. These mean an instant permanent ban." },
  { title: "No scams or asking for money", body: "Never ask for or offer money, loans, gift cards, crypto or payment app transfers like Cash App, Venmo or Zelle. Our scam shield holds suspicious messages for review." },
  { title: "No ads or spam", body: "Apex Chat Date is for meeting people. No selling products, services, subscriptions or adult content." },
  { title: "Keep rooms respectful", body: "No harassment, hate or bullying. No explicit photos or media in public rooms. No unwanted advances. If someone says stop, stop." },
  { title: "Protect privacy", body: "Never share another member's real name, phone, address, socials or private messages without their OK. Contact info in private chats unlocks only after 3 days." },
  { title: "Zero tolerance", body: "Threats, extortion, hate speech or non-consensual content lead to an account hold or a permanent ban, and your identity is added to our banned list." },
];

export const Route = createFileRoute("/rules")({
  head: () => ({
    meta: [
      { title: "Community rules | Apex Chat Date" },
      { name: "description", content: "Apex Chat Date's community rules: adults 18+, real people, no scams, respectful rooms." },
      { property: "og:title", content: "Community rules | Apex Chat Date" },
      { property: "og:description", content: "Apex Chat Date's community rules: adults 18+, real people, no scams, respectful rooms." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RulesPage,
});

function RulesPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">Community rules</h1>
      <p className="mt-2 text-secondary-foreground">Be kind. Be real. Be 18+.</p>
<div className="mt-6 rounded-2xl border-2 border-primary bg-card p-5">
        <h2 className="font-display text-lg font-bold text-foreground">No background checks</h2>
        <p className="mt-1 font-semibold text-foreground">Apex Chat Date does not run criminal background checks on members.</p>
        <p className="mt-1 text-secondary-foreground">A Verified check means we confirmed age (18+) and that the ID matches the selfie. It is not a safety or criminal screening. Use caution, meet in public and never send money.</p>
      </div>
      <ol className="mt-8 space-y-3">
        {RULES.map((r, i) => (
          <li key={r.title} className="flex gap-4 rounded-2xl border border-border bg-card p-5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary font-display font-bold text-primary">{i + 1}</span>
            <div>
              <h2 className="font-display text-lg font-semibold text-foreground">{r.title}</h2>
              <p className="mt-1 text-secondary-foreground">{r.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-8 rounded-2xl border border-border bg-card p-5 text-secondary-foreground">
        See something that breaks these rules? Tap Report on any message or profile, or{" "}
        <Link to="/support" className="text-primary underline">contact support</Link>.
      </div>
    </main>
  );
}
