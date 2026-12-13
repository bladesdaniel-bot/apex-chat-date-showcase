import type { HereFor } from "@/components/lobby/HereForTag";

export type Card = {
  id: string; username: string; photo_path: string | null; verified: boolean;
  here_for: "dating" | "friends" | "just_chatting"; city: string | null; state: string | null; is_staff: boolean;
};
export const hereFor = (h: Card["here_for"]): HereFor => (h === "just_chatting" ? "chatting" : h);
export const hereLabel = { dating: "Dating", friends: "Friends", just_chatting: "Just chatting" } as const;
export const place = (c: Card) => (c.city ? `${c.city}, ${c.state}` : c.state ?? "");

export const ICEBREAKERS = [
  "What's the best taco spot around here?",
  "What song takes you straight back to high school?",
  "Beach, lake or mountains?",
  "What's the last show you binged?",
  "Best thing you ate this week?",
  "What were you doing on a Friday night in the 90s?",
  "Coffee or tea, and how do you take it?",
  "What's a small thing that made your day lately?",
];

export function playChime() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(880, ctx.currentTime);
    o.frequency.setValueAtTime(1320, ctx.currentTime + 0.12);
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.4);
  } catch { /* sound not available */ }
}
