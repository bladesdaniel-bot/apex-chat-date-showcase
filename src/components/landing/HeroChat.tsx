import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { HereForTag, type HereFor } from "@/components/lobby/HereForTag";

type Item =
  | { kind: "msg"; name: string; tag: HereFor; text: string }
  | { kind: "ice"; text: string }
  | { kind: "request"; name: string };

const SCRIPT: Item[] = [
  { kind: "msg", name: "JetSkiJen", tag: "friends", text: "Anyone else heading up to Tahoe this weekend?" },
  { kind: "msg", name: "MarcInSparks", tag: "dating", text: "If the roads stay clear. Kings Beach is my spot." },
  { kind: "msg", name: "Dee_775", tag: "dating", text: "Just moved here! Where are the best tacos in Reno?" },
  { kind: "ice", text: "What's your perfect lake day snack?" },
  { kind: "msg", name: "JetSkiJen", tag: "friends", text: "Dee, try the taco truck on 4th. Trust me." },
  { kind: "request", name: "MarcInSparks" },
];

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

export function HeroChat() {
  const reduced = useReducedMotion();
  const [count, setCount] = useState(SCRIPT.length);

  useEffect(() => {
    if (reduced) return setCount(SCRIPT.length);
    setCount(0);
    let n = 0;
    const id = setInterval(() => {
      n = n >= SCRIPT.length + 2 ? 0 : n + 1; // hold the full card for a beat, then loop
      setCount(Math.min(n, SCRIPT.length));
    }, 1600);
    return () => clearInterval(id);
  }, [reduced]);

  const visible = SCRIPT.slice(0, count);
  const msgs = visible.filter((i) => i.kind !== "request");
  const request = visible.find((i) => i.kind === "request");
  const typing = !reduced && count < SCRIPT.length - 1;

  return (
    <div className="rounded-2xl border border-border bg-card p-5" aria-label="Example of a Apex Chat Date room">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <span className="font-display font-semibold">Reno, NV · 35-44</span>
        <span className="text-xs text-muted-foreground">Preview</span>
      </div>
      <ul className="mt-4 min-h-[22rem] space-y-3" aria-live="off">
        {msgs.map((m, i) =>
          m.kind === "ice" ? (
            <li key={i} className="animate-fade-up mx-auto w-fit rounded-xl border border-romance/50 bg-romance-soft px-4 py-2 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-romance">Icebreaker</p>
              <p className="text-sm">{m.text}</p>
            </li>
          ) : m.kind === "msg" ? (
            <li key={i} className="animate-fade-up flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold text-primary">
                {m.name[0]}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-secondary-foreground">{m.name}</span>
                  <HereForTag kind={m.tag} />
                </div>
                <p className="mt-1 inline-block rounded-xl bg-surface-2 px-3 py-2 text-sm">{m.text}</p>
              </div>
            </li>
          ) : null,
        )}
        {typing && (
          <li className="flex items-center gap-1 pl-11 text-muted-foreground" aria-label="Someone is typing">
            {[0, 1, 2].map((d) => (
              <span key={d} className="animate-typing-dot h-1.5 w-1.5 rounded-full bg-muted-foreground" style={{ animationDelay: `${d * 0.2}s` }} />
            ))}
          </li>
        )}
      </ul>
      <div className={request ? "animate-fade-up" : "invisible"}>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-romance/50 bg-romance-soft p-3">
          <span className="flex min-w-0 items-center gap-2 text-sm">
            <Heart className="h-4 w-4 shrink-0 fill-romance text-romance" aria-hidden />
            <span className="truncate">MarcInSparks sent you a message</span>
          </span>
          <span className="flex min-h-11 shrink-0 items-center rounded-lg bg-romance px-4 text-sm font-semibold text-romance-foreground">Reply</span>
        </div>
      </div>
    </div>
  );
}
