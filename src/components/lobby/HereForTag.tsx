import { cn } from "@/lib/utils";

export type HereFor = "dating" | "friends" | "chatting";

const styles: Record<HereFor, string> = {
  dating: "bg-romance-soft text-romance border-romance/40",
  friends: "bg-friends-soft text-friends border-friends/40",
  chatting: "bg-surface-2 text-muted-foreground border-border-strong",
};
const labels: Record<HereFor, string> = {
  dating: "Dating",
  friends: "Friends",
  chatting: "Just chatting",
};

export function HereForTag({ kind, className }: { kind: HereFor; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        styles[kind],
        className,
      )}
    >
      {labels[kind]}
    </span>
  );
}
