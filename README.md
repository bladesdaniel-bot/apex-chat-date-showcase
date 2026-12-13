# Apex Chat Date

> **Public showcase copy.** This is a public copy of the code behind [apexchatdate.com](https://apexchatdate.com), an 18+ chat room and dating site. The live site runs from a separate private repository.

## Video walkthrough

[Watch the 43-second walkthrough](video/apex-chat-date-walkthrough.mp4) (`video/apex-chat-date-walkthrough.mp4`).

## What it does

- Live chat rooms by city and age group, plus interest rooms, with dating built in
- Member profiles with a **verified selfie**: a live camera photo with an in-browser face check, stored so it can be replaced but never deleted
- Private messages, friend requests, hearts and roses, voice notes and photo sharing
- Scam shield that screens messages server-side, contact info locked for the first 3 days, one-tap report and block
- Web push alerts (VAPID) for new messages, even with the app closed
- Stripe memberships with a founding-member offer, handled through verified webhooks
- Admin tools for verifications, reports, maintenance mode and the ID-check switch

## Tech stack

- **Front end and server:** TypeScript, React, TanStack Start, Tailwind CSS, built with Vite
- **Hosting:** Cloudflare Workers (deployed automatically from GitHub)
- **Database, auth and storage:** Supabase (Postgres with row-level security)
- **Payments:** Stripe
- **Face check:** face-api.js (tiny face detector) running in the browser

## Not included in this public copy

- Environment files and every secret key (see `.env.example`)
- Database scripts that contained staff account details
- The full scam-shield rule list (a few example rules are included instead)
- Admin-only helper tools and site analytics notes

## Run it yourself

1. Create your own Supabase project and Stripe account.
2. Copy `.env.example` to `.env` and fill in your public keys.
3. `npm install`, then `npm run dev`.

---

We are building "Lobby", a website for adults 18+ that brings back old-school chat rooms (like Yahoo chat) with dating built in. Tagline: "Chat like the old days. Date like today." Do NOT build features yet. In this first step, set up the project foundation only. Use the attached screenshot as the visual style for the whole site.

1. Tech: React + TypeScript + Tailwind, Supabase for the database, auth, storage and realtime. Mobile-first: every screen must work great on a phone, and also on desktop.

2. Design system (use everywhere):
- Dark navy background #0F1A2E, raised surfaces #17243D and #132038, borders #2A3A58 and #3A4A68.
- Main accent amber #F2A541 (buttons). Romance accent rose #FF8FAB (dating moments, hearts, chat requests).
- Text #F3F5FA, secondary text #C9D2E3, muted #A9B4C9. Success green #8FE3B0, danger red #F07A8C, alert red #F04A5D, verified blue #5FB3F9.
- Fonts: Space Grotesk for headings, Inter for body text.
- Rounded corners 12-16px, no gradients, no emoji in the UI. Buttons and tap targets at least 44px tall.
- "Here for" tags: Dating = rose pill, Friends = blue pill (#8EC9FF on #13283F), Just chatting = gray pill.

3. Create the app shell: a top nav (logo "Lobby" with a small rose heart, links: Rooms, Members, Map, Local rooms, Safety, Pricing, Log in), a footer (Safety center, Community rules, Help & Support, Privacy, "Adults 18+ only"), and empty routes for these pages:
/ (landing), /join, /verify, /location, /profile, /members, /rooms/:roomId, /rooms/:roomId/voice, /messages, /messages/:chatId, /checkout, /billing, /support, /account-hold, /account-locked, /admin/login, /admin.

4. Rules that apply to EVERY future step:
- Security first. Every Supabase table must have Row Level Security turned on, with policies so members only read and write what they should. Never trust roles or permissions sent from the browser.
- Secrets (Stripe, LiveKit, Twilio, email keys) only live in Supabase secrets and are used only inside Edge Functions, never in front-end code.
- Never show another member's ID photo, ID number, exact GPS coordinates, email, phone or payment details anywhere in the member-facing app.
- Never use fake profiles or bots to make rooms look busy.
- Keep copy short, friendly and plain.

When done, show me the shell and list the routes you created.

**Live site**: https://apexchatdate.com

## How it's hosted

- **Website and server code:** Cloudflare Workers (builds automatically from GitHub on every push to `main`).
- **Database, logins and file storage:** Supabase.
- **Payments:** Stripe (webhook: `/api/public/payments/webhook?env=live`).
- **Login emails:** sent by Supabase through Gmail.
- **Push alerts:** Web Push with our own VAPID keys (`Make Push Keys.bat`).
- **Code:** GitHub (`bladesdaniel-bot/apex-chat-date`). Use `Push to GitHub.bat` to publish changes; Cloudflare puts them live.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
