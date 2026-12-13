import { isOnline } from "@/components/lobby/Avatar";
import { stateCode, US_STATES } from "./us-states";
import type { DirectoryMember } from "./members.functions";

/** Words in the search box that switch the list to distance order instead of name matching. */
export const NEAR_TERMS = ["near me", "nearby", "near", "close", "close by"];

export type MemberFilters = {
  state: string;
  term: string;
  age: string;
  here: string;
  /** "all" or a gender value. */
  gender?: string;
  onlineOnly: boolean;
  nearMe: boolean;
  /** Whole miles, or null for any distance. Only used when near mode is on. */
  radius: number | null;
};

/** True when the member asked for people near them (button on, or they typed "near me"). */
export function wantsNear(f: Pick<MemberFilters, "term" | "nearMe">): boolean {
  return f.nearMe || NEAR_TERMS.includes(f.term.trim().toLowerCase());
}

/** Verified members matching the filters. In near mode: only people with a distance, nearest first. */
export function filterMembers(all: DirectoryMember[], f: MemberFilters): DirectoryMember[] {
  const term = f.term.trim().toLowerCase();
  const near = wantsNear(f);
  // "near me" is a request, not a name to match.
  const textTerm = NEAR_TERMS.includes(term) ? "" : term;
  const list = all.filter((m) =>
    m.verified &&
    (f.state === "all" || stateCode(m.state) === f.state) &&
    (!textTerm || [m.username, m.city, m.state, US_STATES[stateCode(m.state) ?? ""]].some((v) => v?.toLowerCase().includes(textTerm))) &&
    (f.age === "all" || m.age_group === f.age) &&
    (f.here === "all" || m.here_for === f.here) &&
    (!f.gender || f.gender === "all" || m.gender === f.gender) &&
    (!f.onlineOnly || isOnline(m.last_active)) &&
    (!near || (m.miles != null && (f.radius == null || m.miles <= f.radius))),
  );
  return near ? [...list].sort((a, b) => (a.miles ?? Infinity) - (b.miles ?? Infinity)) : list;
}
