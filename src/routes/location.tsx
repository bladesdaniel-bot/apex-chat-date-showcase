import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, MapPin, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useBrowseArea } from "@/hooks/use-browse-area";
import { estimateLocationFromIp, verifyGpsLocation } from "@/lib/location.functions";
import { formatArea, parseArea } from "@/lib/us-states";
import { FormError, PrimaryButton } from "@/components/lobby/ui";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/location")({
  head: () => ({
    meta: [
      { title: "Your location | Apex Chat Date" },
      { name: "description", content: "Verify your city and state to unlock local rooms. Your exact spot is never shown." },
      { property: "og:title", content: "Your location | Apex Chat Date" },
      { property: "og:description", content: "Verify your city and state to unlock local rooms." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LocationPage,
});

function LocationPage() {
  const router = useRouter();
  const { member, ready, refresh } = useAuth();
  const estimate = useServerFn(estimateLocationFromIp);
  const verify = useServerFn(verifyGpsLocation);
  const [ipArea, setIpArea] = useState<{ city: string | null; state: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [browse, setBrowse] = useBrowseArea();
  const [query, setQuery] = useState("");
  const [queryError, setQueryError] = useState<string | null>(null);

  const verified = !!member?.location_verified_at && !!member.state;

  useEffect(() => {
    if (ready && member && !verified) estimate().then(setIpArea).catch(() => setIpArea({ city: null, state: null }));
  }, [ready, member, verified, estimate]);

  if (!ready || !member) return null;

  const profileArea = verified ? { city: member.city, state: member.state } : ipArea;
  const stateOnly = member.show_city_or_state === "state";

  function locate() {
    setError(null);
    if (!navigator.geolocation) return setError("Your device doesn't share location.");
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const r = await verify({ data: { lat: pos.coords.latitude, lon: pos.coords.longitude } });
          if (!r.ok) setError(r.message);
          else {
            sessionStorage.setItem("lobby.locRefreshed", "1");
            await refresh();
          }
        } catch {
          setError("Something went wrong. Try again.");
        } finally {
          setBusy(false);
        }
      },
      () => {
        setBusy(false);
        setError("Location is off. Turn it on in your browser settings to unlock local rooms.");
      },
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 0 },
    );
  }

  function onBrowse(e: FormEvent) {
    e.preventDefault();
    setQueryError(null);
    const a = parseArea(query);
    if (!a) return setQueryError("Try a state like Texas, or a city like Austin, TX.");
    setBrowse(a);
    setQuery("");
  }

  async function setDisplay(v: "city" | "state") {
    if (!member) return;
    await supabase.from("members").update({ show_city_or_state: v }).eq("id", member.id);
    await refresh();
  }

  const ownArea = verified ? formatArea({ city: member.city, state: member.state }) : null;
  const browsing = browse ? formatArea(browse) : ownArea;
  const shownAs = verified ? formatArea({ city: member.city, state: member.state }, stateOnly) : null;

  return (
    <section className="mx-auto w-full max-w-lg px-4 py-6 sm:py-10">
      <div className="mb-6 flex items-center gap-4">
        <button type="button" onClick={() => router.history.back()} aria-label="Back" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="text-4xl font-bold">Your location</h1>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground">Profile location</p>
        <p className="mt-4 flex items-center gap-3 font-display text-3xl font-bold">
          <MapPin className="h-7 w-7 shrink-0 text-primary" aria-hidden />
          {profileArea?.state ? formatArea(profileArea) : ipArea ? "Not sure yet" : "Finding you..."}
        </p>
        {verified ? (
          <p className="mt-4 flex items-center gap-2 text-secondary-foreground">
            <ShieldCheck className="h-5 w-5 text-success" aria-hidden /> Verified with your device. Updates each time you visit.
          </p>
        ) : (
          <>
            <p className="mt-4 text-secondary-foreground">
              Estimated from your internet connection. Verify with your device location to unlock your profile and local rooms.
            </p>
            <PrimaryButton className="mt-6" onClick={locate} disabled={busy}>
              {busy ? "Checking..." : "Verify with my location"}
            </PrimaryButton>
          </>
        )}
        {error && <div className="mt-4"><FormError>{error}</FormError></div>}
      </div>

      <div className="mt-5 rounded-2xl border border-border bg-card p-6">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground">Browsing rooms in</p>
        <p className="mt-3 text-2xl font-semibold">
          {browsing ? <>{browsing}{!browse && " (your area)"}</> : "Main Lounge and interest rooms"}
        </p>
        {browse && (
          <button type="button" onClick={() => setBrowse(null)} className="mt-1 min-h-11 text-sm text-primary underline">
            Back to my area
          </button>
        )}
        <form onSubmit={onBrowse} className="mt-3">
          <label htmlFor="area" className="text-secondary-foreground">Search another city or state</label>
          <div className="mt-3 flex gap-3">
            <input
              id="area"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Texas or Austin, TX"
              className="min-h-14 min-w-0 flex-1 rounded-2xl border border-border bg-background px-4 text-base placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
            <button type="submit" className="min-h-14 rounded-2xl bg-primary px-6 font-semibold text-primary-foreground">Go</button>
          </div>
        </form>
        {queryError && <p className="mt-2 text-sm text-destructive">{queryError}</p>}
        <p className="mt-3 text-sm text-muted-foreground">Browsing another area never changes your profile location.</p>
      </div>

      <h2 className="mt-8 text-xl font-semibold">Others see on your profile</h2>
      <div className="mt-3 grid grid-cols-2 gap-3" role="radiogroup">
        {([["city", "City and state"], ["state", "State only"]] as const).map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={member.show_city_or_state === v}
            disabled={member.location_hidden}
            onClick={() => setDisplay(v)}
            className={cn(
              "min-h-14 rounded-2xl border text-base font-medium",
              member.show_city_or_state === v ? "border-2 border-primary bg-primary/15 text-primary" : "border-border-strong bg-background",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-secondary-foreground">
        {member.location_hidden ? "Your city, state and distance are hidden from other members. Staff can still see your captured city and state."
          : shownAs ? <>Shown as: <span className="font-semibold text-foreground">{shownAs}</span>. Distance is shown in rounded miles.</> : "Verify your location to show it."}
      </p>

      <div className="mt-8 rounded-2xl border border-success/30 bg-success/10 p-5 text-secondary-foreground">
        We use your device location to show your city and state, and to show other members roughly how many miles away you are. Your exact spot is never shown to anyone. To stop fake locations, we also compare it
        with your internet connection, and accounts that keep showing up in different places get reviewed. Location off? You
        can still use the Main Lounge and interest rooms, but local rooms and your profile stay locked until it's verified.
      </div>
    </section>
  );
}
