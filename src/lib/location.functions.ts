import type { Json } from "@/integrations/supabase/types";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { stateCode } from "./us-states";

type Area = { city: string | null; state: string | null };

function clientIp(): string | null {
  return getRequestHeader("cf-connecting-ip") ?? getRequestIP({ xForwardedFor: true }) ?? null;
}

async function lookupIp(ip: string | null): Promise<Area> {
  if (!ip) return { city: null, state: null };
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,country_code,city,region_code`);
    if (!res.ok) return { city: null, state: null };
    const j = (await res.json()) as { success?: boolean; country?: string; country_code?: string; city?: string; region_code?: string };
    if (!j.success) return { city: null, state: null };
    if (j.country_code !== "US") return { city: j.city ?? null, state: j.country ?? j.country_code ?? null };
    return { city: j.city ?? null, state: stateCode(j.region_code) };
  } catch {
    return { city: null, state: null };
  }
}

/** Rough city/state from the member's internet connection. Never returns coordinates. */
export const estimateLocationFromIp = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => lookupIp(clientIp()));

/** Turns device GPS into city + state on the server. Coordinates are used once and never stored or returned. */
export const verifyGpsLocation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    let gps: Area = { city: null, state: null };
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&addressdetails=1&lat=${data.lat}&lon=${data.lon}`;
      const res = await fetch(url, { headers: { "User-Agent": "Apex Chat Date/1.0 (location verification)", "Accept-Language": "en" } });
      if (res.ok) {
        const j = (await res.json()) as { address?: Record<string, string> };
        const a = j.address ?? {};
        const city = a["city"] ?? a["town"] ?? a["village"] ?? a["hamlet"] ?? a["county"] ?? a["state"] ?? null;
        // US members keep a state code; everyone else is stored as their country name.
        gps = a["country_code"] === "us"
          ? { city, state: stateCode(a["ISO3166-2-lvl4"] ?? a["state"]) }
          : { city, state: a["country"] ?? null };
      }
    } catch {
      // fall through
    }
    if (!gps.state || !gps.city) {
      return { ok: false as const, message: "We couldn't find a city for your location. Try again in a moment." };
    }

    const ip = await lookupIp(clientIp());
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { error } = await supabaseAdmin
      .from("members")
      .update({ city: gps.city, state: gps.state, location_verified_at: new Date().toISOString() })
      .eq("id", userId);
    if (error) return { ok: false as const, message: "Something went wrong saving your location." };

    // GPS vs IP safety check: store only states, never coordinates or raw IPs
    const { data: priv } = await supabaseAdmin
      .from("member_private")
      .select("ip_state_history, gps_lat, gps_lon, gps_at")
      .eq("member_id", userId)
      .maybeSingle();
    const history = Array.isArray(priv?.ip_state_history) ? (priv!.ip_state_history as Json[]) : [];
    const entry = { at: new Date().toISOString(), gps_state: gps.state, ip_state: ip.state };
    await supabaseAdmin
      .from("member_private")
      .update({ ip_state_history: [entry, ...history].slice(0, 50), updated_at: entry.at, gps_lat: data.lat, gps_lon: data.lon, gps_at: entry.at })
      .eq("member_id", userId);

    // Location flags only alert staff. They never put the account on hold or hide the member.
    if (ip.state && ip.state !== gps.state) {
      await supabaseAdmin.from("flags").insert({
        member_id: userId,
        type: "location",
        risk: "low",
        details: { reason: "GPS and internet in different states", gps_state: gps.state, ip_state: ip.state, alert_only: true },
      });
    }
    if (priv?.gps_lat != null && priv.gps_lon != null) {
      const { milesBetween } = await import("@/lib/distance");
      const moved = Math.round(milesBetween(priv.gps_lat, priv.gps_lon, data.lat, data.lon));
      if (moved >= 300) {
        await supabaseAdmin.from("flags").insert({
          member_id: userId,
          type: "location",
          risk: "low",
          details: { reason: "Traveling", miles_moved: moved, since: priv.gps_at, gps_state: gps.state, alert_only: true },
        });
      }
    }

    return { ok: true as const, city: gps.city, state: gps.state };
  });
