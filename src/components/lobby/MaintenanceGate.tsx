import { Link, useLocation } from "@tanstack/react-router";
import { Wrench } from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useMaintenance } from "@/hooks/use-maintenance";
import { showMaintenance } from "@/lib/maintenance";

export function MaintenanceGate({ children }: { children: ReactNode }) {
  const { ready, isStaff } = useAuth();
  const { pathname } = useLocation();
  const status = useMaintenance();
  const staffLogin = pathname.replace(/\/$/, "") === "/admin/login";

  if (staffLogin || (ready && isStaff)) return <>{children}</>;
  if (!ready || (status.isPending && status.data === undefined)) {
    return <div className="flex min-h-screen items-center justify-center" role="status">Loading Apex Chat Date...</div>;
  }
  if (status.isError && status.data === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-sm text-center">
          <h1 className="text-2xl font-bold">We couldn't check site availability</h1>
          <button type="button" onClick={() => void status.refetch()} className="mt-6 min-h-12 rounded-2xl bg-primary px-6 font-semibold text-primary-foreground">Try again</button>
          <Link to="/admin/login" className="mt-4 flex min-h-11 items-center justify-center text-sm text-muted-foreground">Staff login</Link>
        </div>
      </div>
    );
  }
  if (!showMaintenance(status.data === true, isStaff, pathname)) return <>{children}</>;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <section className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 text-center sm:p-10">
        <p className="font-display text-xl font-bold">Apex Chat Date</p>
        <div className="mx-auto mt-8 flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface-2 text-primary"><Wrench className="h-8 w-8" aria-hidden="true" /></div>
        <h1 className="mt-6 text-3xl font-bold">We'll be back soon</h1>
        <p className="mt-4 text-secondary-foreground">We're taking a short break for maintenance. Please check back soon.</p>
        <p className="mt-3 text-sm text-muted-foreground">Your account, photos and conversations are still here.</p>
        <button type="button" disabled={status.isFetching} onClick={() => void status.refetch()} className="mt-8 flex min-h-12 w-full items-center justify-center rounded-2xl bg-primary px-6 font-semibold text-primary-foreground disabled:opacity-50">{status.isFetching ? "Checking..." : "Check again"}</button>
        <Link to="/admin/login" className="mt-4 flex min-h-11 items-center justify-center text-sm text-muted-foreground">Staff login</Link>
      </section>
    </main>
  );
}