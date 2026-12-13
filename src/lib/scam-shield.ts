// Server-side scam shield rules. Pure function so it can be tested.
// Public showcase copy: a few example rules. The live site's full rule list is kept private
// so scammers can't read exactly what gets blocked.
const RULES: { reason: string; re: RegExp }[] = [
  { reason: "money request", re: /\b(send|wire)\b[^.]{0,30}\b(money|cash)\b/i },
  { reason: "gift cards", re: /\bgift\s?cards?\b/i },
  { reason: "crypto", re: /\b(crypto|bitcoin)\b/i },
];

export function scanMessage(text: string): { ok: true } | { ok: false; reason: string } {
  for (const r of RULES) if (r.re.test(text)) return { ok: false, reason: r.reason };
  return { ok: true };
}

// ---- Private chats + first-message notes ----
const CONTACT: RegExp[] = [
  /\d{3}[\s.-]\d{3}[\s.-]\d{4}/, // phone (example)
  /[\w.+-]+@[\w-]+\.[\w.]+/, // email (example)
];
const MONEY = /\b(gift\s?cards?|crypto|bitcoin|wire\s?transfer)\b/i; // examples
const OFFSITE = /\b(text me|call me|my number)\b/i; // examples

export const CONTACT_LOCKED_NOTE = "Contact info, links and other apps unlock after 3 days of chatting.";
export const HELD_NOTE = "Held for review.";
export const UNLOCK_MS = 3 * 24 * 60 * 60 * 1000;

export type DMScan = { kind: "ok"; offsite: boolean } | { kind: "blocked"; note: string } | { kind: "held"; note: string };

/** contactUnlocked = the two members have chatted for 3+ days. */
export function scanDM(text: string, contactUnlocked: boolean): DMScan {
  if (!contactUnlocked && CONTACT.some((r) => r.test(text))) return { kind: "blocked", note: CONTACT_LOCKED_NOTE };
  if (MONEY.test(text)) return { kind: "held", note: HELD_NOTE };
  return { kind: "ok", offsite: OFFSITE.test(text) };
}

/** First notes on a new chat: no contact info, apps or money talk at all. */
export function scanNote(text: string): { ok: true } | { ok: false; note: string } {
  if (CONTACT.some((r) => r.test(text))) return { ok: false, note: "Notes can't include phone numbers, emails, links or other apps." };
  if (MONEY.test(text)) return { ok: false, note: "Notes can't mention money, payment apps or crypto." };
  return { ok: true };
}
