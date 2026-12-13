import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export function VerifiedBadge({ className, showLabel = false }: { className?: string; showLabel?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-verified", className)} title="Verified">
      <BadgeCheck className="h-4 w-4" aria-hidden />
      {showLabel ? <span className="text-xs font-medium">Verified</span> : <span className="sr-only">Verified</span>}
    </span>
  );
}

export function MemberName({ username, verified, className }: { username: string; verified: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <span>{username}</span>
      {verified && <VerifiedBadge />}
    </span>
  );
}
