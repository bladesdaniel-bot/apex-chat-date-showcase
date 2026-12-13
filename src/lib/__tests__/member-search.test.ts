import { describe, expect, it } from "vitest";
import { filterMembers, wantsNear, type MemberFilters } from "../member-search";
import type { DirectoryMember } from "../members.functions";

const now = new Date().toISOString();

function mk(over: Partial<DirectoryMember>): DirectoryMember {
  return {
    id: crypto.randomUUID(),
    username: "someone",
    photo_path: null,
    selfie_path: null,
    selfie_taken_at: null,
    bio: null,
    looking_for: null,
    body_type: null, gender: null, looking_to_meet: null, first_name: null,
    city: null,
    state: "TX",
    age_group: "25-34",
    here_for: "dating",
    verified: true,
    last_active: now,
    miles: null,
    age: 30,
    ...over,
  };
}

const near = mk({ username: "alex", miles: 3 });
const mid = mk({ username: "sam", miles: 40 });
const far = mk({ username: "jordan", miles: 900 });
const noGps = mk({ username: "test_member", miles: null });

const base: MemberFilters = { state: "all", term: "", age: "all", here: "all", onlineOnly: false, nearMe: false, radius: null };

describe("members search", () => {
  it("typing 'near me' lists the closest member first and drops anyone without a distance", () => {
    const got = filterMembers([far, mid, near, noGps], { ...base, term: "near me" }).map((m) => m.username);
    expect(got).toEqual(["alex", "sam", "jordan"]);
  });

  it("the Near me button does the same thing as typing it", () => {
    expect(wantsNear({ term: "", nearMe: true })).toBe(true);
    expect(wantsNear({ term: "austin", nearMe: false })).toBe(false);
    const got = filterMembers([far, mid, near, noGps], { ...base, nearMe: true }).map((m) => m.username);
    expect(got).toEqual(["alex", "sam", "jordan"]);
  });

  it("within 25 miles keeps only people closer than that", () => {
    const got = filterMembers([far, mid, near, noGps], { ...base, nearMe: true, radius: 25 }).map((m) => m.username);
    expect(got).toEqual(["alex"]);
  });

  it("a normal search still matches usernames and ignores distance", () => {
    const got = filterMembers([far, mid, near, noGps], { ...base, term: "reb" }).map((m) => m.username);
    expect(got).toEqual(["sam"]);
  });

  it("near mode with no distance data at all returns nobody", () => {
    expect(filterMembers([noGps, mk({ username: "other" })], { ...base, nearMe: true })).toHaveLength(0);
  });
});

describe("gender filter", () => {
  it("shows only the chosen gender", () => {
    const w = mk({ username: "w", gender: "woman" });
    const m = mk({ username: "m", gender: "man" });
    expect(filterMembers([w, m], { ...base, gender: "woman" }).map((x) => x.username)).toEqual(["w"]);
  });
});
