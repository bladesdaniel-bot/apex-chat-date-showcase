import { useRouter, useLocation } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

/** Goes to the previous page (scroll position restored by the router); falls back to `fallback` if there is no history. */
export function BackButton({ fallback = "/", className = "" }: { fallback?: string; className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Go back"
      onClick={() => {
        if (typeof window !== "undefined" && window.history.length > 1) router.history.back();
        else router.navigate({ to: fallback });
      }}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-strong hover:bg-card ${className}`}
    >
      <ChevronLeft className="h-5 w-5" />
    </button>
  );
}

export function HeaderBack() {
  const { pathname } = useLocation();
  if (pathname === "/") return null;
  return <BackButton />;
}
