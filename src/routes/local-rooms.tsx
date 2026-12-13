import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { RoomsList } from "@/components/rooms/RoomsList";

export const Route = createFileRoute("/local-rooms")({
  head: () => ({
    meta: [
      { title: "Local rooms | Apex Chat Date" },
      { name: "description", content: "Live chat rooms: interest rooms nationwide plus your city and age group." },
      { property: "og:title", content: "Local rooms | Apex Chat Date" },
      { property: "og:description", content: "Live chat rooms for verified adults." },
    ],
  }),
  component: () => (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">Local rooms</h1>
      <div className="mt-6"><ClientOnly><RoomsList /></ClientOnly></div>
    </div>
  ),
});
