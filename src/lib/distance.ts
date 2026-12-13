/** Miles between two GPS points (haversine). */
export function milesBetween(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(bLat - aLat), dLon = r(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(dLon / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

/** Whole miles, never below 1, so no one can pinpoint a member. */
export function roundMiles(mi: number): number {
  return Math.max(1, Math.round(mi));
}

export function distanceLabel(mi: number | null | undefined): string | null {
  if (mi == null) return null;
  return mi <= 1 ? "Less than 1 mile away" : `${mi} miles away`;
}
