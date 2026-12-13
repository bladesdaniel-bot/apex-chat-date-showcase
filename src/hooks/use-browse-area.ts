import { useCallback, useEffect, useState } from "react";
import type { Area } from "@/lib/us-states";

const KEY = "lobby.browseArea";

/** The area a member is browsing. Kept on this device only; never touches the profile location. */
export function useBrowseArea() {
  const [area, setArea] = useState<Area | null>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setArea(JSON.parse(raw) as Area);
    } catch {
      /* ignore */
    }
  }, []);
  const update = useCallback((a: Area | null) => {
    setArea(a);
    if (a) localStorage.setItem(KEY, JSON.stringify(a));
    else localStorage.removeItem(KEY);
  }, []);
  return [area, update] as const;
}
