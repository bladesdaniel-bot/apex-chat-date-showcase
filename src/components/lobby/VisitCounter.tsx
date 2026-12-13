import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { recordVisit, removeMyVisit } from "@/lib/visits.functions";

const MEMBER_DEVICE = "apex_member_device";

/**
 * Counts signed-out visitors once per tab session. Devices that have ever signed in
 * are never counted, and signing in removes today's mark from this device.
 */
export function VisitCounter() {
  const { ready, user } = useAuth();
  const record = useServerFn(recordVisit);
  const remove = useServerFn(removeMyVisit);
  useEffect(() => {
    if (!ready) return;
    if (user) {
      localStorage.setItem(MEMBER_DEVICE, "1");
      if (!sessionStorage.getItem("lobby_visit_cleared")) {
        sessionStorage.setItem("lobby_visit_cleared", "1");
        remove().catch(() => {});
      }
      return;
    }
    if (localStorage.getItem(MEMBER_DEVICE)) return;
    if (sessionStorage.getItem("lobby_visit")) return;
    sessionStorage.setItem("lobby_visit", "1");
    record().catch(() => {});
  }, [ready, user, record, remove]);
  return null;
}
