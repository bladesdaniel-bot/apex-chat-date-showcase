import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { MapPin, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { verifyGpsLocation } from "@/lib/location.functions";
import { formatArea } from "@/lib/us-states";
import { FormError, GhostButton, PrimaryButton } from "./ui";

export function SignupLocationStep({ onDone }: { onDone: () => void }) {
  const { member, refresh } = useAuth();
  const verify = useServerFn(verifyGpsLocation);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const located = !!member?.location_verified_at && !!member.state;

  function locate() {
    setError(null);
    if (!navigator.geolocation) {
      setError("Your device doesn't share location. You can add it later.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const result = await verify({ data: { lat: position.coords.latitude, lon: position.coords.longitude } });
        if (!result.ok) {
          setError(result.message);
          return;
        }
        sessionStorage.setItem("lobby.locRefreshed", "1");
        await refresh();
      } catch {
        setError("We couldn't save your location. Try again, or add it later.");
      } finally {
        setBusy(false);
      }
    }, () => {
      setBusy(false);
      setError("Location is off. Allow it in your browser settings, or add it later.");
    }, { enableHighAccuracy: false, timeout: 20000, maximumAge: 0 });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-5">
        {located ? <ShieldCheck className="h-6 w-6 shrink-0 text-success" aria-hidden /> : <MapPin className="h-6 w-6 shrink-0 text-primary" aria-hidden />}
        <div className="min-w-0">
          <p className="font-semibold">{located && member ? formatArea({ city: member.city, state: member.state }) : "Find people near you"}</p>
          <p className="mt-2 text-secondary-foreground">{member?.location_hidden ? "Your city, state and distance are hidden from other members. Your captured area is still available to staff." : "Only your city or state and approximate distance are shown to members—not your exact location."}</p>
        </div>
      </div>
      <FormError>{error}</FormError>
      {located ? (
        <PrimaryButton onClick={onDone}>Continue to ID verification</PrimaryButton>
      ) : (
        <>
          <PrimaryButton onClick={locate} disabled={busy}>{busy ? "Checking..." : "Use my location"}</PrimaryButton>
          <GhostButton onClick={onDone} disabled={busy}>Add location later</GhostButton>
        </>
      )}
    </div>
  );
}