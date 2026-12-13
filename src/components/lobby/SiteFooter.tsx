import { Link } from "@tanstack/react-router";
import { Logo } from "./Logo";

const links = [
  { to: "/safety", label: "Safety center" },
  { to: "/rules", label: "Community rules" },
  { to: "/support", label: "Help & Support" },
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface-2">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <Logo />
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-2 gap-y-1">
            {links.map((l) => (
              <li key={l.to}>
                <Link
                  to={l.to}
                  className="flex min-h-11 items-center px-2 text-sm text-secondary-foreground hover:text-foreground"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="text-sm">
          <p className="font-medium text-primary">Adults 18+ only</p>
          <p className="mt-1 text-secondary-foreground">© 2026 Apex Chat Date. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
