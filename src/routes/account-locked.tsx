import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/account-locked")({
  head: () => ({
    meta: [
      { title: "Account locked | Apex Chat Date" },
      { name: "description", content: "Your account has been locked." },
      { property: "og:title", content: "Account locked | Apex Chat Date" },
      { property: "og:description", content: "Your account has been locked." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <div className="mx-auto max-w-md space-y-4 px-4 py-12 text-center">
      <h1 className="font-display text-3xl font-bold">Account locked</h1>
      <p className="text-lg text-secondary-foreground">Your account has been locked.</p>
      <p className="text-secondary-foreground">Think this is a mistake? Message us. We deal with every concern within 24 hours.</p>
      <Link to="/support" search={{ topic: "Account locked" }} className="flex min-h-14 items-center justify-center rounded-2xl bg-primary text-lg font-semibold text-primary-foreground">Contact support</Link>
    </div>
  ),
});
