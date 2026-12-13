import { createFileRoute } from "@tanstack/react-router";
import { Pricing } from "@/components/landing/Pricing";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing | Apex Chat Date" },
      { name: "description", content: "Founding Member deals, $9.99/mo or $79/yr, with a 14-day free trial." },
      { property: "og:title", content: "Pricing | Apex Chat Date" },
      { property: "og:description", content: "Founding Member deals, $9.99/mo or $79/yr, with a 14-day free trial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20"><Pricing /></section>
  ),
});
