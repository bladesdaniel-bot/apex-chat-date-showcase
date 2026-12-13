import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { setIdCheckRequired } from "@/lib/verification-settings.functions";
import { cn } from "@/lib/utils";

export function IdCheckSwitch() {
  const { idRequired, refresh } = useAuth();
  const save = useServerFn(setIdCheckRequired);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      await save({ data: { required: !idRequired } });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't change it.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <p className="font-semibold">ID check at sign-up</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {idRequired ? "On. New members send an ID and selfie." : "Off. New members join with a profile photo, no ID. No Verified badge until they send one."}
          </p>
        </div>
        <button type="button" role="switch" aria-checked={idRequired} aria-label="ID check at sign-up" disabled={busy} onClick={toggle}
          className={cn("relative h-11 w-20 shrink-0 rounded-full border border-border transition-colors", idRequired ? "bg-primary" : "bg-surface-2")}>
          <span className={cn("absolute top-1 h-8 w-8 rounded-full bg-foreground transition-all", idRequired ? "left-10" : "left-1")} />
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  );
}
