import { toast } from "sonner";
import { createFileRoute, Link } from "@tanstack/react-router";
import { forwardRef, useRef, useState, type ReactNode, useEffect } from "react";
import { ChevronDown, MapPin, ShieldCheck } from "lucide-react";
import { Pricing } from "@/components/landing/Pricing";
import { HeroChat } from "@/components/landing/HeroChat";
import { CityMap } from "@/components/landing/CityMap";
import { AGE_GROUPS, CITIES_BY_STATE, STATE_NAMES } from "@/data/cities";
import { useAuth } from "@/hooks/use-auth";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useActiveRooms } from "@/hooks/use-active-rooms";
import { ActiveCount } from "@/components/lobby/ActiveCount";
import { ActiveNow } from "@/components/rooms/ActiveNow";
import { GuestMembers } from "@/components/lobby/GuestMembers";
import { Users } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Apex Chat Date | Chat like the old days. Date like today." },
      { name: "description", content: "Old-school chat rooms with dating built in. Verified adults 18+, chat rooms in every city and age group." },
      { property: "og:title", content: "Apex Chat Date | Chat like the old days. Date like today." },
      { property: "og:description", content: "Old-school chat rooms with dating built in. Verified adults 18+." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const INTEREST_ROOMS = [
  { name: "Main Lounge", body: "The big open room for every adult 18 and up. Start here." },
  { name: "Boaters & Water People", body: "Liveaboards, weekend sailors and lake regulars." },
  { name: "90s Throwback", body: "Old-school chat energy. Music, movies, nostalgia." },
  { name: "Night Owls", body: "Up late after a shift? Somebody else is too." },
  { name: "New Here", body: "Friendly hosts help you learn the ropes." },
];

const SAFETY = [
  ["Real 18+ age verification", "A real person reviews your ID and selfie at sign-up. No minors, no exceptions."],
  ["Scam shield", "Messages asking for money, gift cards, crypto or moving off-site get flagged and hidden."],
  ["One-tap report and block", "Every message and profile can be reported in a single tap, and reports reach a moderator."],
  ["Consent-first private messages", "Nobody can message you privately until you accept. Strangers cannot send photos."],
  ["Photo and profile checks", "Profile photos are screened, and stolen or fake photos get the account removed."],
  ["Location privacy", "Members see your city and a rounded distance in miles, never your exact spot."],
] as const;

const STATE_OPTIONS = Object.entries(STATE_NAMES).sort((a, b) => a[1].localeCompare(b[1]));

function Index() {
  const [state, setState] = useState("NV");
  const [city, setCity] = useState("");
  const citySection = useRef<HTMLElement>(null);
  const restored = useRef(false);

  // Remember the chosen state/city so coming back from a room keeps it.
  useEffect(() => {
    const st = sessionStorage.getItem("home-state");
    const c = sessionStorage.getItem("home-city");
    if (st) setState(st);
    if (c) setCity(c);
    restored.current = true;
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    sessionStorage.setItem("home-state", state);
    sessionStorage.setItem("home-city", city);
  }, [state, city]);

  function pickCity(st: string, c: string) {
    setState(st);
    setCity(c);
    citySection.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  return (
    <>
      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 md:py-20 lg:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Old-school chat rooms + dating · Adults 18+</p>
          <h1 className="mt-4 text-4xl font-bold leading-[1.05] sm:text-5xl lg:text-6xl">
            Chat like the old days. <span className="text-romance">Date like today.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-secondary-foreground">
            Remember Yahoo chat? The same live rooms and good conversation, now with dating built in, designed to keep bots,
            scammers and creeps out. Every member is personally reviewed and verified.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/join" className="flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90">
              Verify and join
            </Link>
            <a href="#rooms" className="flex min-h-12 items-center justify-center rounded-xl border border-romance/60 px-6 font-medium text-romance hover:bg-romance-soft">
              Peek inside a room
            </a>
          </div>
        </div>
        <HeroChat />
      </section>

      <MembersBand />

      <Band>
        <h2 className="text-3xl font-bold sm:text-4xl">Light up your city</h2>
        <p className="mt-2 text-secondary-foreground">Every city gets its own age-group rooms. Tap one to see them.</p>
        <div className="mt-8"><CityMap onPick={pickCity} /></div>
      </Band>

      <Band id="rooms" alt>
        <h2 className="text-3xl font-bold sm:text-4xl">Pick a room, say hi</h2>
        <p className="mt-2 text-secondary-foreground">
          Interest rooms are open to everyone nationwide. Every member shows what they're here for: Dating, Friends or Just chatting.
        </p>
        <div className="mt-8"><ActiveNowHome /></div>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {INTEREST_ROOMS.map((r) => (
            <li key={r.name}>
              <InterestRoomCard name={r.name} body={r.body} />
            </li>
          ))}
        </ul>
      </Band>

      <Band ref={citySection} id="cities">
        <CityRooms state={state} city={city} setState={(s) => { setState(s); setCity(""); }} setCity={setCity} />
      </Band>

      <Band alt>
        <h2 className="text-3xl font-bold sm:text-4xl">Built safe from day one</h2>
        <p className="mt-2 max-w-xl text-secondary-foreground">The old chat sites died because nobody kept them clean. Here is what is different.</p>
        <ul className="mt-8 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {SAFETY.map(([t, b]) => (
            <li key={t} className="flex gap-4 rounded-2xl border border-border bg-background/40 p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-primary">
                <ShieldCheck className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h3 className="font-semibold">{t}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{b}</p>
              </div>
            </li>
          ))}
        </ul>
      </Band>

      <Band>
        <h2 className="text-3xl font-bold sm:text-4xl">Real people. Every account verified by a real person.</h2>
        <p className="mt-2 max-w-xl text-secondary-foreground">Most chat and dating apps let anyone in with just an email. Apex Chat Date doesn't.</p>
        <div className="mt-8 overflow-hidden rounded-2xl border border-border">
          <div className="grid grid-cols-3 bg-surface-2 px-4 py-3 text-sm font-semibold">
            <span></span><span className="text-muted-foreground">Typical apps</span><span className="text-primary">Apex Chat Date</span>
          </div>
          {COMPARE.map(([row, other, lobby]) => (
            <div key={row} className="grid grid-cols-3 gap-2 border-t border-border px-4 py-3 text-sm">
              <span className="font-semibold">{row}</span>
              <span className="text-muted-foreground">{other}</span>
              <span>{lobby}</span>
            </div>
          ))}
        </div>
      </Band>

      <Band alt>
        <Pricing />
      </Band>
    </>
  );
}

function MembersBand() {
  const { ready, member } = useAuth();
  if (!ready) return null;
  if (member) {
    return (
      <Band alt>
        <Link to="/members" className="flex min-h-16 items-center gap-4 rounded-2xl border border-primary/60 bg-background p-5 hover:bg-surface-2">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Users className="h-6 w-6" aria-hidden /></span>
          <span className="flex-1">
            <span className="block text-xl font-bold">See who's here</span>
            <span className="block text-sm text-secondary-foreground">Browse verified members near you, see who's online and send a message.</span>
          </span>
          <span className="font-semibold text-primary">Members</span>
        </Link>
      </Band>
    );
  }
  return (
    <Band alt>
      <h2 className="text-3xl font-bold sm:text-4xl">Meet verified members</h2>
      <p className="mt-2 text-secondary-foreground">Real people, every one checked with a real ID. Look around free. Join to say hi.</p>
      <div className="mt-8"><GuestMembers limit={8} blurPhotos /></div>
      <Link to="/members" className="mt-6 inline-flex min-h-12 items-center rounded-xl border border-primary/60 px-6 font-semibold text-primary hover:bg-surface-2">See all members</Link>
    </Band>
  );
}

const COMPARE: [string, string, string][] = [
  ["Sign up", "Email only", "Government ID and selfie, personally reviewed"],
  ["Bots and fake profiles", "Common", "Every member is personally reviewed with government ID and a selfie"],
  ["Scams", "Reported after the fact", "Scam shield checks every message"],
  ["Contact info", "Shared right away", "Unlocks after 3 days of chatting"],
  ["Ads", "Banners and pop-ups", "None"],
  ["Pay to be seen", "Boosts and credits", "Never. One simple membership"],
];

const Band = forwardRef<HTMLElement, { children: ReactNode; alt?: boolean; id?: string }>(({ children, alt, id }, ref) => (
  <section ref={ref} id={id} className={alt ? "scroll-mt-16 bg-card" : "scroll-mt-16"}>
    <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">{children}</div>
  </section>
));
Band.displayName = "Band";

function Select({ id, label, value, onChange, children }: { id: string; label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 block text-sm text-secondary-foreground">{label}</span>
      <span className="relative block">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)}
          className="min-h-12 w-full appearance-none rounded-xl border border-border bg-card px-4 pr-10 text-base text-foreground focus:border-primary focus:outline-none">
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      </span>
    </label>
  );
}

function CityRooms({ state, city, setState, setCity }: { state: string; city: string; setState: (s: string) => void; setCity: (c: string) => void }) {
  const { member } = useAuth();
  const cities = CITIES_BY_STATE[state] ?? [];
  const shown = city ? cities.filter((c) => c.name === city) : cities;
  const stateName = STATE_NAMES[state] ?? state;

  return (
    <>
      <h2 className="text-3xl font-bold sm:text-4xl">Your city, your age group</h2>
      <p className="mt-2 max-w-2xl text-secondary-foreground">
        Rooms in big cities and small towns across all 50 states, plus DC and Puerto Rico. Every city is split into age-group
        rooms, and your age group comes from your verified ID, so nobody can fake it.
      </p>
      <p className="mt-4 inline-flex min-h-11 flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm">
        <MapPin className="h-4 w-4 text-primary" aria-hidden />
        Rooms near you: <span className="font-semibold">{member?.city && member.state ? `${member.city}, ${member.state}` : "Verify your location to see them"}</span>
        <Link to="/location" className="text-primary underline">{member?.city ? "Change" : "Set location"}</Link>
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Select id="state" label="State" value={state} onChange={setState}>
          {STATE_OPTIONS.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </Select>
        <Select id="city" label="City" value={city} onChange={setCity}>
          <option value="">All cities in {stateName}</option>
          {cities.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
        </Select>
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        {city ? `Rooms in ${city}, ${stateName}` : `Rooms in all ${cities.length} cities in ${stateName}`}
      </p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((c) => (
          <li key={c.name} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate font-semibold">{c.name}</h3>
                <p className="text-xs text-muted-foreground">{stateName}</p>
              </div>
              <span className={c.major ? "shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary" : "shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-secondary-foreground"}>
                {c.major ? "Major city" : "Small city"}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {AGE_GROUPS.map((a) => (
                <AgeRoomButton key={a} city={c.name} state={state} age={a} />
              ))}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 flex gap-3 rounded-xl border border-dashed border-border-strong bg-card p-4 text-sm text-secondary-foreground">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
        Don't see your town? Every member's GPS-verified city gets its own age-group rooms automatically. Until a small town has
        enough members, its rooms are shared with the nearest city.
      </p>
    </>
  );
}


function ActiveNowHome() {
  const { user } = useAuth();
  const { rooms } = useActiveRooms();
  return <ActiveNow rooms={rooms} signedIn={!!user} />;
}

function AgeRoomButton({ city, state, age }: { city: string; state: string; age: string }) {
  const { user } = useAuth();
  const { countFor } = useActiveRooms();
  const n = countFor({ city, state, age });
  const label = <span className="flex items-center gap-2">{age}{n > 0 && <ActiveCount n={n} compact />}</span>;
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const cls = "flex min-h-11 items-center justify-center rounded-full border border-border-strong text-sm hover:border-primary hover:text-primary disabled:opacity-60";
  if (!user) return <Link to="/join" className={cls}>{label}</Link>;
  async function go() {
    setBusy(true);
    let roomId: string | null = null;
    const { data: found } = await supabase.from("rooms").select("id").eq("type", "city_age").ilike("city", city).eq("state", state).eq("age_group", age as never).maybeSingle();
    roomId = found?.id ?? null;
    if (!roomId) {
      const { data } = await supabase.rpc("open_city_room", { _city: city, _state: state, _age: age as never });
      roomId = (data as string) ?? null;
    }
    setBusy(false);
    if (!roomId) { toast.error("Couldn't open that room. Try again."); return; }
    navigate({ to: "/rooms/$roomId", params: { roomId } });
  }
  return <button type="button" onClick={go} disabled={busy} className={cls}>{label}</button>;
}

function InterestRoomCard({ name, body }: { name: string; body: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const cls = "block h-full w-full rounded-2xl border border-border bg-background/40 p-5 text-left hover:border-primary";
  const { countFor } = useActiveRooms();
  const inner = (<><div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{name}</h3><ActiveCount n={countFor({ name })} /></div><p className="mt-1 text-sm text-muted-foreground">{body}</p></>);
  if (!user) return <Link to="/join" className={cls}>{inner}</Link>;
  async function go() {
    const { data } = await supabase.from("rooms").select("id").eq("type", "interest").eq("name", name).maybeSingle();
    if (!data) { toast.error("Couldn't open that room. Try again."); return; }
    navigate({ to: "/rooms/$roomId", params: { roomId: data.id } });
  }
  return <button type="button" onClick={go} className={cls}>{inner}</button>;
}
