import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useBrowseArea } from "@/hooks/use-browse-area";
import { useActiveRooms } from "@/hooks/use-active-rooms";
import { ActiveCount } from "@/components/lobby/ActiveCount";
import { ActiveNow } from "@/components/rooms/ActiveNow";

type Room = { id: string; type: "interest" | "city_age"; name: string; description: string | null; city: string | null; state: string | null; age_group: string | null };
const AGE_ORDER = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"];

export function RoomsList() {
  const { user, member, ready } = useAuth();
  const [browse] = useBrowseArea();
  const [interest, setInterest] = useState<Room[]>([]);
  const [city, setCity] = useState<Room[]>([]);
  const { rooms: active, countFor } = useActiveRooms();
  const area = browse ?? (member?.city && member.state ? { city: member.city, state: member.state } : null);

  useEffect(() => {
    if (!user) return;
    supabase.from("rooms").select("*").eq("type", "interest").order("created_at").then(({ data }) => setInterest((data ?? []) as Room[]));
  }, [user]);
  useEffect(() => {
    if (!user || !area?.city) return setCity([]);
    supabase.from("rooms").select("*").eq("type", "city_age").ilike("city", area.city).eq("state", area.state!)
      .then(({ data }) => setCity(((data ?? []) as Room[]).sort((a, b) => AGE_ORDER.indexOf(a.age_group!) - AGE_ORDER.indexOf(b.age_group!))));
  }, [user, area?.city, area?.state]);

  if (ready && !user)
    return (
      <div className="py-10 text-center">
        <p className="text-secondary-foreground">Rooms are for verified members.</p>
        <Link to="/join" className="mt-4 inline-flex min-h-12 items-center rounded-xl bg-primary px-6 font-semibold text-primary-foreground">Log in or join</Link>
      </div>
    );

  return (
    <div className="space-y-10">
      <ActiveNow rooms={active} signedIn />
      <section>
        <h2 className="text-2xl font-bold">Interest rooms</h2>
        <p className="mt-1 text-sm text-muted-foreground">Open to everyone nationwide.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {interest.map((r) => (
            <li key={r.id}>
              <Link to="/rooms/$roomId" params={{ roomId: r.id }} className="block h-full min-h-11 rounded-2xl border border-border bg-card p-5 hover:border-primary">
                <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{r.name}</h3><ActiveCount n={countFor({ id: r.id })} /></div>
                {r.description && <p className="mt-1 text-sm text-muted-foreground">{r.description}</p>}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="text-2xl font-bold">{area?.city ? `${area.city}, ${area.state}` : "Your city rooms"}</h2>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4 text-primary" aria-hidden />
          {area?.city ? "Every room is open. Jump into any age group." : "Verify your location to unlock your city rooms."}
          <Link to="/location" className="text-primary underline">{area?.city ? "Change area" : "Set location"}</Link>
        </p>
        {area?.city && city.length === 0 && <p className="mt-4 text-secondary-foreground">No rooms here yet. They open the first time a verified member lives here.</p>}
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {city.map((r) => {
            const mine = member?.age_group === r.age_group && member?.city?.toLowerCase() === r.city?.toLowerCase() && member?.state === r.state;
            return (
              <li key={r.id}>
                <Link to="/rooms/$roomId" params={{ roomId: r.id }} className={`flex min-h-14 flex-col items-center justify-center rounded-xl border p-3 ${mine ? "border-primary bg-primary/10" : "border-border bg-card"}`}>
                  <span className="font-semibold">{r.age_group}</span>
                  <ActiveCount n={countFor({ id: r.id })} compact />
                  {mine && <span className="text-xs text-primary">Your room</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
