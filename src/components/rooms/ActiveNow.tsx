import { Link } from "@tanstack/react-router";
import { ActiveCount } from "@/components/lobby/ActiveCount";
import type { ActiveRoom } from "@/hooks/use-active-rooms";

export function ActiveNow({ rooms, signedIn }: { rooms: ActiveRoom[]; signedIn: boolean }) {
  const top = rooms.slice(0, 8);
  return (
    <section>
      <h2 className="text-2xl font-bold">Active right now</h2>
      {top.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">No one's in a room right now. Be the first to say hi.</p>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {top.map((r) => {
            const title = r.type === "interest" ? r.name : `${r.city}, ${r.state}`;
            const sub = r.type === "interest" ? "Nationwide" : `Ages ${r.age_group}`;
            const cls = "flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 hover:border-primary";
            const inner = (<><span className="min-w-0"><span className="block truncate font-semibold">{title}</span><span className="block text-xs text-muted-foreground">{sub}</span></span><ActiveCount n={r.active} /></>);
            return <li key={r.room_id}>{signedIn ? <Link to="/rooms/$roomId" params={{ roomId: r.room_id }} className={cls}>{inner}</Link> : <Link to="/join" className={cls}>{inner}</Link>}</li>;
          })}
        </ul>
      )}
    </section>
  );
}
