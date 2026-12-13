import { Link } from "@tanstack/react-router";
import { Heart, MessageSquare } from "lucide-react";

export function Logo() {
  return (
    <Link to="/" className="flex min-h-11 items-center gap-2" aria-label="Apex Chat Date home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <MessageSquare className="h-5 w-5" strokeWidth={2.25} />
      </span>
      <span className="font-display text-xl font-bold">Apex Chat Date</span>
      <Heart className="h-4 w-4 fill-romance text-romance" aria-hidden />
    </Link>
  );
}
