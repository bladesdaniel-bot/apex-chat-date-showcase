import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";

const INCLUDED = [
  "Unlimited chat in every room",
  "Instant private messaging, no request needed",
  "Your city and age-group rooms, plus every interest room",
  "Profile with photo, age, body type and what you're looking for",
  "Voice notes in rooms and private chats",
  "See who viewed your profile",
  "Find members by state, distance, age and here-for",
  "Verified badge and scam shield protection",
];

export function Pricing() {
  return (
    <div id="pricing" className="mx-auto max-w-4xl">
      <h2 className="text-center text-3xl font-bold sm:text-4xl">Simple, honest pricing</h2>
      <div className="mt-8 rounded-2xl border-2 border-primary/70 bg-primary/10 p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Launch offer</p>
        <h3 className="mt-1 text-2xl font-bold">Become a <span className="text-romance">Founding Member</span></h3>
        <p className="mt-1 text-secondary-foreground">The earlier you join, the better your deal. One per verified person.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {[
            ["First 200 members", "Free for life", "+ Founding Member badge"],
            ["Next 300 members", "$4.99/mo for life", "14-day free trial, then half price"],
            ["Everyone after", "$9.99/mo", "14-day free trial, cancel anytime"],
          ].map(([a, b, c]) => (
            <div key={a} className="rounded-xl bg-background p-4">
              <p className="text-sm text-muted-foreground">{a}</p>
              <p className="mt-1 text-xl font-bold">{b}</p>
              <p className="text-sm text-secondary-foreground">{c}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-secondary-foreground">
          Founding deals stay active while your account is in good standing and you log in at least once every 3 months. Your $4.99
          spot is held during your free trial. Cancel before it ends and the spot goes to the next person in line.
        </p>
      </div>

      <div className="mt-6 rounded-2xl border-2 border-primary/70 bg-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-semibold">Apex Chat Date Membership</h3>
            <p className="text-sm text-muted-foreground">Everything included. Try it free for 14 days.</p>
          </div>
          <div className="text-right"><p className="font-display text-3xl font-bold">$9.99/mo</p><p className="text-sm text-secondary-foreground">or $79/yr</p></div>
        </div>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {INCLUDED.map((i) => (
            <li key={i} className="flex gap-3 text-secondary-foreground">
              <Check className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />{i}
            </li>
          ))}
        </ul>
        <Link to="/checkout" className="mt-6 flex min-h-12 items-center justify-center rounded-xl bg-primary font-semibold text-primary-foreground hover:bg-primary/90">
          Start your 14-day free trial
        </Link>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          One free trial per verified person. We email you 3 days before your first charge, and you can cancel anytime before it.
        </p>
      </div>
    </div>
  );
}
