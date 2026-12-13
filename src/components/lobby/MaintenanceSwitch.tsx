import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMaintenance, maintenanceKey } from "@/hooks/use-maintenance";
import { setMaintenanceMode } from "@/lib/maintenance.functions";
import { cn } from "@/lib/utils";

export function MaintenanceSwitch() {
  const status = useMaintenance();
  const queryClient = useQueryClient();
  const save = useServerFn(setMaintenanceMode);
  const mutation = useMutation({
    mutationFn: (input: { data: { enabled: boolean } }) => save(input),
    onSuccess: async (result) => {
      queryClient.setQueryData(maintenanceKey, result.enabled);
      await queryClient.invalidateQueries({ queryKey: maintenanceKey });
    },
  });
  const enabled = status.data === true;

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h2 className="font-semibold">Maintenance mode</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {status.isPending ? "Checking status..." : enabled ? "On. Visitors and members see a temporary maintenance screen. Staff keep access." : "Off. The website is open as usual."}
          </p>
        </div>
        <button type="button" role="switch" aria-label="Maintenance mode" aria-checked={enabled}
          disabled={status.data === undefined || status.isError || mutation.isPending}
          onClick={() => {
            if (!enabled && !window.confirm("Turn on maintenance mode? Visitors and members will see a holding screen. Staff can still sign in. Payments and push notifications are not paused.")) return;
            mutation.mutate({ data: { enabled: !enabled } });
          }}
          className={cn("relative h-11 w-20 shrink-0 rounded-full border border-border transition-colors disabled:opacity-50", enabled ? "bg-primary" : "bg-surface-2")}>
          <span className={cn("absolute top-1 h-8 w-8 rounded-full bg-foreground transition-all", enabled ? "left-10" : "left-1")} />
        </button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Turn it off here to reopen. Existing visitors update within 30 seconds or when they return to the app. Payments and push notifications continue.</p>
      {(status.isError || mutation.isError) && <p role="alert" className="mt-2 text-sm text-destructive">{mutation.error?.message ?? "Couldn't check the setting. Try again."}</p>}
      {status.isError && <button type="button" onClick={() => void status.refetch()} className="mt-2 min-h-11 rounded-xl border border-border px-4">Try again</button>}
    </div>
  );
}