import { createFileRoute } from "@tanstack/react-router";

const SECTIONS: { title: string; items: string[] }[] = [
  { title: "Who can use Apex Chat Date", items: [
    "You must be 18 or older and verify your identity to use member features.",
    "One account per person. Fake, shared or impersonation accounts are not allowed.",
  ]},
  { title: "Our content and brand", items: [
    "The Apex Chat Date name, logo, design, text, features and code belong to Apex Chat Date and are protected by copyright and trademark law.",
    "You may not copy, resell, reverse engineer or build a copy of this site or any part of it.",
    "No scraping, bots or automated collection of member profiles, messages or site content.",
  ]},
  { title: "Your content", items: [
    "You own the photos and messages you post. You give us permission to show them on the site so the service works.",
    "Don't post anything you don't have the right to share.",
  ]},
  { title: "Conduct", items: [
    "Follow the Community rules. Scams, harassment, threats, minors and selling anything are banned.",
    "We may remove content, suspend or ban accounts that break these terms.",
  ]},
  { title: "Memberships and payments", items: [
    "Paid plans renew automatically until you cancel. You can cancel anytime from Billing.",
    "Payments are handled by Stripe.",
  ]},
  { title: "Safety", items: [
    "Apex Chat Date does not run criminal background checks on members. Use care when meeting anyone in person.",
  ]},
  { title: "Limits", items: [
    "The site is provided as is. We aren't responsible for how members act on or off the site.",
    "We may update these terms. Continuing to use the site means you accept the latest version.",
  ]},
  { title: "Contact", items: [
    "Questions? Use Help & Support. We respond within 24 hours.",
  ]},
];

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service | Apex Chat Date" },
      { name: "description", content: "The rules for using Apex Chat Date, including ownership of our brand and content." },
      { property: "og:title", content: "Terms of Service | Apex Chat Date" },
      { property: "og:description", content: "The rules for using Apex Chat Date, including ownership of our brand and content." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-foreground">Terms of Service</h1>
      <p className="mt-2 text-sm text-secondary-foreground">Last updated November 2026</p>
      {SECTIONS.map((s) => (
        <section key={s.title} className="mt-8">
          <h2 className="font-display text-xl font-semibold text-foreground">{s.title}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-secondary-foreground">
            {s.items.map((i) => <li key={i}>{i}</li>)}
          </ul>
        </section>
      ))}
      <p className="mt-10 text-sm text-secondary-foreground">© 2026 Apex Chat Date. All rights reserved.</p>
    </main>
  );
}
