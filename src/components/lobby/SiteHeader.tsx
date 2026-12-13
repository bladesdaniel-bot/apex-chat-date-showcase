import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { Logo } from "./Logo";
import { AddAppButton } from "./AddAppButton";
import { AlertsButton } from "./AlertsButton";
import { HeaderBack } from "./BackButton";
import { useAuth } from "@/hooks/use-auth";
import { MemberName } from "./VerifiedBadge";
import { supabase } from "@/integrations/supabase/client";
import { useEffect } from "react";

function useUnread(enabled: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) { setN(0); return; }
    const load = () => { void supabase.rpc("unread_dm_count").then(({ data }) => setN(typeof data === "number" ? data : 0)); };
    load();
    const t = setInterval(load, 15000);
    window.addEventListener("dm-read", load);
    window.addEventListener("dm-refresh", load);
    return () => {
      clearInterval(t);
      window.removeEventListener("dm-read", load);
      window.removeEventListener("dm-refresh", load);
    };
  }, [enabled]);
  return n;
}

function UnreadPill({ n }: { n: number }) {
  if (!n) return null;
  return <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground" aria-label={`${n} unread`}>{n > 99 ? "99+" : n}</span>;
}

const links = [
  { to: "/rooms", label: "Rooms" },
  { to: "/members", label: "Members" },
  { to: "/map", label: "Map" },
  { to: "/local-rooms", label: "Local rooms" },
  { to: "/safety", label: "Safety" },
  { to: "/pricing", label: "Pricing" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { session, member, signOut, isStaff } = useAuth();
  const unread = useUnread(!!session);
  useEffect(() => {
    const n = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (!n.setAppBadge) return;
    void (unread > 0 ? n.setAppBadge(unread) : n.clearAppBadge?.())?.catch(() => {});
  }, [unread]);
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2">
          <HeaderBack />
          <Logo />
        </div>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={l.to === "/members"
                ? "flex min-h-11 items-center rounded-full border border-primary/60 bg-primary/15 px-4 text-sm font-semibold text-primary"
                : "flex min-h-11 items-center rounded-lg px-3 text-sm text-secondary-foreground transition-colors hover:text-foreground"}
              activeProps={{ className: "text-foreground" }}
            >
              {l.label}
            </Link>
          ))}
          <AddAppButton variant="nav" />
          {session && <AlertsButton compact />}
          {session ? (
            <>
              <Link to="/messages" className="flex min-h-11 items-center rounded-lg px-3 text-sm text-secondary-foreground hover:text-foreground" activeProps={{ className: "text-foreground" }}>
                Messages<UnreadPill n={unread} />
              </Link>
              {isStaff && (
                <Link to="/admin" className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-primary">Staff dashboard</Link>
              )}
              <Link to="/profile" className="ml-2 flex min-h-11 items-center rounded-xl px-3 text-sm font-medium hover:bg-card">
                <MemberName username={member?.username ?? "You"} verified={!!member?.verified} />
              </Link>
              <button type="button" onClick={signOut} className="flex min-h-11 items-center rounded-xl border border-border-strong px-4 text-sm font-medium hover:bg-card">
                Log out
              </button>
            </>
          ) : (
            <Link
              to="/join"
              search={{ mode: "login" }}
              className="ml-2 flex min-h-11 items-center rounded-xl border border-border-strong px-4 text-sm font-medium hover:bg-card"
            >
              Log in
            </Link>
          )}
        </nav>
        <button
          type="button"
          className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-border-strong lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          {!open && unread > 0 && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-accent" aria-hidden />}
        </button>
      </div>
      {open && (
        <nav className="border-t border-border bg-background px-4 pb-4 lg:hidden" aria-label="Mobile">
          <ul className="flex flex-col pt-2">
            {links.map((l) => (
              <li key={l.to}>
                <Link
                  to={l.to}
                  onClick={() => setOpen(false)}
                  className={l.to === "/members"
                    ? "flex min-h-12 items-center rounded-lg border border-primary/60 bg-primary/15 px-3 text-base font-semibold text-primary"
                    : "flex min-h-12 items-center rounded-lg px-3 text-base text-secondary-foreground hover:bg-card hover:text-foreground"}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <AddAppButton onDone={() => setOpen(false)} />
          {session ? (
            <div className="mt-3 grid gap-2">
              {isStaff && (
                <Link to="/admin" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-center rounded-xl bg-primary font-semibold text-primary-foreground">
                  Staff dashboard
                </Link>
              )}
              <Link to="/messages" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-center rounded-xl bg-card font-medium">
                Messages<UnreadPill n={unread} />
              </Link>
              <AlertsButton />
              <Link to="/profile" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-center rounded-xl bg-card font-medium">
                <MemberName username={member?.username ?? "You"} verified={!!member?.verified} />
              </Link>
              <button type="button" onClick={() => { setOpen(false); void signOut(); }} className="flex min-h-12 items-center justify-center rounded-xl border border-border-strong font-medium">
                Log out
              </button>
            </div>
          ) : (
            <Link
              to="/join"
              search={{ mode: "login" }}
              onClick={() => setOpen(false)}
              className="mt-3 flex min-h-12 items-center justify-center rounded-xl border border-border-strong font-medium"
            >
              Log in
            </Link>
          )}
          {!session && (
            <Link to="/admin/login" onClick={() => setOpen(false)} className="mt-2 flex min-h-12 items-center justify-center rounded-xl text-sm text-secondary-foreground">
              Team login
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
