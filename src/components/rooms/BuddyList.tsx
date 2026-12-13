import { X } from "lucide-react";
import { type Card, hereLabel, place } from "./types";

type Buddy = Card & { presence: "online" | "away" };

export function BuddyList({ buddies, onClose }: { buddies: Buddy[]; onClose: () => void }) {
  const online = buddies.filter((b) => b.presence === "online");
  const away = buddies.filter((b) => b.presence === "away");
  return (
    <aside className="flex h-full flex-col overflow-hidden rounded-xl border-2 border-buddy-header/60 bg-buddy text-buddy-foreground" aria-label="Buddy List">
      <div className="flex items-center justify-between bg-buddy-header px-4 py-2">
        <h2 className="font-display text-lg font-bold text-primary-foreground">Buddy List</h2>
        <button onClick={onClose} aria-label="Close buddy list" className="flex h-11 w-11 items-center justify-center rounded-md border border-buddy/50 text-buddy">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <Group label="Online" count={online.length} tone="text-buddy-online" dot="bg-buddy-online" list={online} detail />
        <Group label="Away" count={away.length} tone="text-buddy-away" dot="bg-buddy-away" list={away} />
      </div>
    </aside>
  );
}

function Group({ label, count, tone, dot, list, detail }: { label: string; count: number; tone: string; dot: string; list: Buddy[]; detail?: boolean }) {
  return (
    <details open className="mb-4">
      <summary className={`cursor-pointer font-bold ${tone}`}>{label} ({count})</summary>
      <ul className="mt-2 space-y-3 pl-3">
        {list.map((b) => (
          <li key={b.id} className="flex items-start gap-3">
            <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${dot}`} aria-hidden />
            <div className="min-w-0">
              <p className={detail ? "truncate font-semibold" : "truncate text-buddy-muted"}>{b.username}</p>
              {detail && (
                <p className="truncate text-sm text-buddy-muted">
                  {b.is_staff ? "Moderator" : [place(b), hereLabel[b.here_for]].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
          </li>
        ))}
        {list.length === 0 && <li className="text-sm text-buddy-muted">Nobody yet</li>}
      </ul>
    </details>
  );
}
