import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { verifyGpsLocation } from "@/lib/location.functions";

/** Refreshes the profile location from GPS once per visit, only if the member already allowed location. */
export function LocationRefresher() {
  const { member, refresh , pendingReview } = useAuth();
  const canUse = !!member?.verified || pendingReview;
  const verify = useServerFn(verifyGpsLocation);
  const done = useRef(false);

  useEffect(() => {
    if (!canUse || done.current) return;
    if (sessionStorage.getItem("lobby.locRefreshed")) return;
    done.current = true;
    if (!navigator.geolocation || !navigator.permissions) return;
    navigator.permissions.query({ name: "geolocation" }).then((p) => {
      if (p.state !== "granted") return;
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          sessionStorage.setItem("lobby.locRefreshed", "1");
          const r = await verify({ data: { lat: pos.coords.latitude, lon: pos.coords.longitude } });
          if (r.ok) await refresh();
        },
        () => {},
        { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
      );
    }).catch(() => {});
  }, [canUse, verify, refresh]);

  return null;
}
