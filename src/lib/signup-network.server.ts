import { isIP } from "node:net";

export function normalizeSignupIp(value: string | null | undefined): string | null {
  const ip = value?.split(",")[0]?.trim();
  return ip && isIP(ip) ? ip : null;
}

export async function signupIpLocation(ip: string | null) {
  const empty = { city: null, region: null, country: null };
  if (!ip) return empty;
  try {
    const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,city,region,country`, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return empty;
    const body = await response.json() as { success?: boolean; city?: string; region?: string; country?: string };
    if (!body.success) return empty;
    return { city: body.city ?? null, region: body.region ?? null, country: body.country ?? null };
  } catch { return empty; }
}