export const US_STATES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

export function stateCode(input: string | null | undefined): string | null {
  if (!input) return null;
  const v = input.trim();
  const up = v.toUpperCase().replace(/^US-/, "");
  if (US_STATES[up]) return up;
  const hit = Object.entries(US_STATES).find(([, name]) => name.toLowerCase() === v.toLowerCase());
  return hit ? hit[0] : null;
}

export type Area = { city: string | null; state: string };

/** Parses "Texas", "TX" or "Austin, TX" / "Austin, Texas". */
export function parseArea(input: string): Area | null {
  const parts = input.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 1) {
    const s = stateCode(parts[0]);
    return s ? { city: null, state: s } : null;
  }
  if (parts.length === 2) {
    const s = stateCode(parts[1]);
    const city = parts[0]!.replace(/[^a-zA-Z .'-]/g, "").slice(0, 60);
    return s && city ? { city, state: s } : null;
  }
  return null;
}

export function formatArea(a: { city?: string | null; state?: string | null }, stateOnly = false) {
  if (!a.state) return "";
  return !stateOnly && a.city ? `${a.city}, ${a.state}` : US_STATES[a.state] ?? a.state;
}
