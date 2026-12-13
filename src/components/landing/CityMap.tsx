import { US_DOTS, projectLonLat } from "@/data/us-dots";

export type MapCity = { name: string; state: string; lon: number; lat: number; label?: boolean };

export const MAP_CITIES: MapCity[] = [
  { name: "Seattle", state: "WA", lon: -122.33, lat: 47.61, label: true },
  { name: "Portland", state: "OR", lon: -122.68, lat: 45.52 },
  { name: "Boise", state: "ID", lon: -116.2, lat: 43.6 },
  { name: "San Francisco", state: "CA", lon: -122.42, lat: 37.77, label: true },
  { name: "Reno", state: "NV", lon: -119.81, lat: 39.53, label: true },
  { name: "Los Angeles", state: "CA", lon: -118.24, lat: 34.05, label: true },
  { name: "Las Vegas", state: "NV", lon: -115.14, lat: 36.17, label: true },
  { name: "Phoenix", state: "AZ", lon: -112.07, lat: 33.45, label: true },
  { name: "Salt Lake City", state: "UT", lon: -111.89, lat: 40.76 },
  { name: "Albuquerque", state: "NM", lon: -106.65, lat: 35.08 },
  { name: "Denver", state: "CO", lon: -104.99, lat: 39.74, label: true },
  { name: "Billings", state: "MT", lon: -108.5, lat: 45.78 },
  { name: "Omaha", state: "NE", lon: -95.94, lat: 41.26 },
  { name: "Kansas City", state: "MO", lon: -94.58, lat: 39.1 },
  { name: "Oklahoma City", state: "OK", lon: -97.52, lat: 35.47 },
  { name: "Dallas", state: "TX", lon: -96.8, lat: 32.78, label: true },
  { name: "Austin", state: "TX", lon: -97.74, lat: 30.27 },
  { name: "Houston", state: "TX", lon: -95.37, lat: 29.76, label: true },
  { name: "Minneapolis", state: "MN", lon: -93.27, lat: 44.98, label: true },
  { name: "Fargo", state: "ND", lon: -96.79, lat: 46.88 },
  { name: "Chicago", state: "IL", lon: -87.63, lat: 41.88, label: true },
  { name: "St. Louis", state: "MO", lon: -90.2, lat: 38.63 },
  { name: "Detroit", state: "MI", lon: -83.05, lat: 42.33, label: true },
  { name: "Nashville", state: "TN", lon: -86.78, lat: 36.16, label: true },
  { name: "New Orleans", state: "LA", lon: -90.07, lat: 29.95, label: true },
  { name: "Atlanta", state: "GA", lon: -84.39, lat: 33.75, label: true },
  { name: "Charlotte", state: "NC", lon: -80.84, lat: 35.23 },
  { name: "Orlando", state: "FL", lon: -81.38, lat: 28.54 },
  { name: "Miami", state: "FL", lon: -80.19, lat: 25.76, label: true },
  { name: "Washington", state: "DC", lon: -77.04, lat: 38.9, label: true },
  { name: "New York City", state: "NY", lon: -74.0, lat: 40.71, label: true },
  { name: "Boston", state: "MA", lon: -71.06, lat: 42.36, label: true },
  { name: "Pittsburgh", state: "PA", lon: -79.99, lat: 40.44 },
  { name: "Columbus", state: "OH", lon: -82.99, lat: 39.96 },
];

const dots = US_DOTS.split(" ").map((p) => p.split(",").map(Number) as [number, number]);

export function CityMap({ onPick }: { onPick: (state: string, city: string) => void }) {
  return (
    <div>
      <svg viewBox="0 0 1000 560" className="h-auto w-full" role="group" aria-label="Map of US cities with rooms">
        <g className="fill-border-strong">
          {dots.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={2.6} />
          ))}
        </g>
        {MAP_CITIES.map((c, i) => {
          const { x, y } = projectLonLat(c.lon, c.lat);
          return (
            <g
              key={c.name + c.state}
              role="button"
              tabIndex={0}
              aria-label={`${c.name} rooms`}
              className="cursor-pointer focus:outline-none [&:focus-visible>circle:last-of-type]:stroke-primary"
              onClick={() => onPick(c.state, c.name)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPick(c.state, c.name))}
            >
              <circle cx={x} cy={y} r={22} fill="transparent" />
              <circle cx={x} cy={y} r={6} className="animate-pulse-ring fill-romance" style={{ animationDelay: `${(i % 8) * 0.3}s` }} />
              <circle cx={x} cy={y} r={11} className="fill-none stroke-romance/40" strokeWidth={1.5} />
              <circle cx={x} cy={y} r={5.5} className="fill-romance stroke-background" strokeWidth={1.5} />
              {c.label && (
                <text x={x} y={y + 22} textAnchor="middle" className="fill-foreground text-[13px] font-semibold">
                  {c.name}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        {[
          ["AK", "Anchorage", "Anchorage, Alaska"],
          ["HI", "Honolulu", "Honolulu, Hawaii"],
        ].map(([st, city, label]) => (
          <button
            key={st}
            type="button"
            onClick={() => onPick(st!, city!)}
            className="flex min-h-11 items-center gap-2 rounded-full border border-border-strong bg-card px-4 text-sm hover:border-romance"
          >
            <span className="h-2 w-2 rounded-full bg-romance" aria-hidden />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
