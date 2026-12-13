import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ActiveRoom = { room_id: string; type: "interest" | "city_age"; name: string; city: string | null; state: string | null; age_group: string | null; active: number };

// One shared fetch for the whole page, refreshed every 5s while anything uses it.
let cache: ActiveRoom[] = [];
const subs = new Set<(r: ActiveRoom[]) => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let channel: ReturnType<typeof supabase.channel> | null = null;
const load = () => supabase.rpc("active_rooms").then(({ data }) => { if (data) { cache = data as ActiveRoom[]; subs.forEach((f) => f(cache)); } });

/** Real member counts per room (people currently inside). */
export function useActiveRooms() {
  const [rooms, setRooms] = useState<ActiveRoom[]>(cache);
  useEffect(() => {
    subs.add(setRooms);
    void load();
    if (!timer) {
      timer = setInterval(load, 2000);
      channel = supabase.channel(`active-rooms-${Math.random().toString(36).slice(2)}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "room_members" }, () => void load())
        .subscribe();
    }
    return () => { subs.delete(setRooms); if (subs.size === 0 && timer) { clearInterval(timer); timer = null; if (channel) { void supabase.removeChannel(channel); channel = null; } } };
  }, []);
  const countFor = (q: { id?: string; name?: string; city?: string; state?: string; age?: string }) => {
    const r = rooms.find((x) => q.id ? x.room_id === q.id : q.city
      ? x.type === "city_age" && x.city?.toLowerCase() === q.city.toLowerCase() && x.state === q.state && x.age_group === q.age
      : x.type === "interest" && x.name === q.name);
    return r?.active ?? 0;
  };
  return { rooms, countFor };
}
