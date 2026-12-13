import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { MapPin } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

/** Sends verified members (staff too) with no verified location to /location once per login, then keeps a reminder banner up. */
export function LocationPrompt() {
  const { ready, member , pendingReview } = useAuth();
  const canUse = !!member?.verified || pendingReview;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const needs = ready && canUse && !!member && !(member.location_verified_at && member.state);

  useEffect(() => {
    if (!needs || pathname === "/location" || pathname === "/admin/login") return;
    if (sessionStorage.getItem("lobby.locAsked")) return;
    sessionStorage.setItem("lobby.locAsked", "1");
    navigate({ to: "/location" });
  }, [needs, pathname, navigate]);

  if (!needs) return null;
  if (pathname === "/location" || pathname.startsWith("/admin")) return null;
  return (
    <div className="border-b border-primary/40 bg-primary/10">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <p className="flex items-center gap-2 text-sm text-foreground">
          <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          Your location is hidden. Update it so members can see your city and how far away you are.
        </p>
        <Link to="/location" className="inline-flex min-h-11 shrink-0 items-center rounded-2xl bg-primary px-5 font-semibold text-primary-foreground">
          Update my location
        </Link>
      </div>
    </div>
  );
}
