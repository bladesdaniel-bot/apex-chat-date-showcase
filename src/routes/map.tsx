import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "@/components/lobby/PagePlaceholder";

export const Route = createFileRoute("/map")({
  head: () => ({
    meta: [
      { title: "Map | Apex Chat Date" },
      { name: "description", content: "See which areas are active." },
      { property: "og:title", content: "Map | Apex Chat Date" },
      { property: "og:description", content: "See which areas are active." },
    ],
  }),
  component: () => <PagePlaceholder title="Map" description="See which areas are active." />,
});
