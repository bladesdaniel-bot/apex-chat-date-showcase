import { createFileRoute, Link } from "@tanstack/react-router";

const SECTIONS: { title: string; items: string[] }[] = [
  { title: "What we collect", items: [
    "Account details: username, email, phone number and birth date.",
    "Signup and sign-in connections: your IP address and its approximate city, region and country, for account safety. We also capture your next connection when you sign in or return with an existing session. Internet locations can be inaccurate, especially with VPNs or mobile networks.",
    "Verification: a photo of your government ID and a camera selfie. We keep only a scrambled (hashed) version of your ID number, never the raw number.",
    "Location: your device GPS when you verify location, plus the state your internet connection points to. Used for city rooms, distance and safety checks.",
    "Profile: photo, bio, city, age group and what you're here for.",
    "Activity: room messages, private chats, reports, blocks and support tickets.",
    "Device and safety signals: device IDs and the state your internet connection comes from, to stop banned members from coming back.",
    "Payments: handled by Stripe. We see your plan, status and the last 4 digits of your card, never your full card number.",
  ]},
  { title: "What other members see", items: [
    "Your username, photo, bio, Verified check, age group, what you're here for and your city and state (or state only, if you choose).",
    "How far away you are, rounded to whole miles. Your exact location is never shown.",
    "When you hide your location, other members cannot see your city, state or distance. Staff can still see your captured city and state for safety.",
    "Never your ID, selfie, email, phone, birth date, signup or sign-in IP address, exact location or payment details.",
  ]},
  { title: "Why we use it", items: [
    "To confirm every member is a real adult, 18 or older.",
    "We do not use your ID for criminal background checks or send it to screening agencies. Apex Chat Date does not run criminal background checks on members.",
    "To put you in the right city and age-group rooms and show distance.",
    "To scan messages for scams and keep contact info locked for the first 3 days.",
    "To spot fake accounts, location tricks and banned members.",
    "To run your membership and answer support requests.",
  ]},
  { title: "Who can see your private data", items: [
    "Only the site owner can view ID photos and selfies, and every time an ID is unlocked it is logged.",
    "Our safety team sees reports, held messages and flagged accounts to keep Apex Chat Date safe.",
    "Only the owner and staff accounts can see signup and sign-in IP addresses and their approximate locations. Staff may open an external IP lookup, which shares that IP with the lookup service.",
    "Stripe processes payments. We don't sell your data or share it with advertisers.",
    "We may share information with police if the law requires it or someone is in danger.",
  ]},
  { title: "Site statistics", items: [
    "We collect basic visit statistics: pages visited, where visitors came from, country, browser, operating system, device type, time on page, page speed, errors and clicks.",
    "It uses no cookies, stores nothing on your device, doesn't keep IP addresses and doesn't identify you. Detailed data is kept for 90 days and daily summaries for a year.",
  ]},
  { title: "Your device", items: [
    "When you sign in, your browser stores a login token so you stay signed in. Log out to remove it.",
    "Your join chime setting and the area you're browsing may be saved in your browser.",
  ]},
  { title: "How long we keep it", items: [
    "Voice recordings that aren't flagged are deleted after 30 days.",
    "If you cancel, your account is paused, not deleted, so you can come back.",
    "Banned members' scrambled ID details are kept to stop them from rejoining.",
  ]},
  { title: "Your choices", items: [
    "Hide yourself from Members near you at any time.",
    "Show your city and state, or state only.",
    "When location privacy changes are available, hide your city, state and distance from other members. If the owner disables changes, your existing hidden choice stays hidden.",
    "Turn off device location. You'll still have the Main Lounge and interest rooms.",
    "Ask us for a copy of your data or to delete your account through Help & Support.",
  ]},
];

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy notice | Apex Chat Date" },
      { name: "description", content: "What Apex Chat Date collects, what other members can see, and how we protect your ID, location and messages." },
      { property: "og:title", content: "Privacy notice | Apex Chat Date" },
      { property: "og:description", content: "What Apex Chat Date collects, what other members can see, and how we protect your ID, location and messages." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">Privacy notice</h1>
      <p className="mt-2 text-secondary-foreground">What we collect, why, and who can see it. Plain and simple.</p>
      <div className="mt-8 space-y-3">
        {SECTIONS.map((s) => (
          <section key={s.title} className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-display text-lg font-semibold text-foreground">{s.title}</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-secondary-foreground">
              {s.items.map((i) => <li key={i}>{i}</li>)}
            </ul>
          </section>
        ))}
      </div>
      <div className="mt-8 rounded-2xl border border-border bg-card p-5">
        <p className="text-secondary-foreground">Questions about your privacy? We're here to help.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/support" className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground">Contact support</Link>
          <Link to="/safety" className="inline-flex min-h-11 items-center rounded-xl border border-border px-5 font-semibold text-foreground">Safety center</Link>
        </div>
      </div>
    </main>
  );
}
