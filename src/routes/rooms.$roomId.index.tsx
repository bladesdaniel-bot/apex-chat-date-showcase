import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { RoomView } from "@/components/rooms/RoomView";

export const Route = createFileRoute("/rooms/$roomId/")({
  head: () => ({
    meta: [
      { title: "Chat room | Apex Chat Date" },
      { name: "description", content: "A live Apex Chat Date chat room." },
      { property: "og:title", content: "Chat room | Apex Chat Date" },
      { property: "og:description", content: "A live Apex Chat Date chat room." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RoomPage,
});

function RoomPage() {
  const { roomId } = Route.useParams();
  return <ClientOnly><RoomView key={roomId} roomId={roomId} /></ClientOnly>;
}
