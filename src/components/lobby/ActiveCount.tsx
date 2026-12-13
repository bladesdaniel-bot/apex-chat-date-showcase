export function ActiveCount({ n, compact }: { n: number; compact?: boolean }) {
  if (n <= 0) return <span className="text-xs text-muted-foreground">{compact ? "0" : "Quiet"}</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
      <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
      {n}{compact ? "" : " in room"}
    </span>
  );
}
