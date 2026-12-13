import { createFileRoute, redirect } from "@tanstack/react-router";
import { VOICE_ROOMS_ENABLED } from "@/lib/features";
import { PagePlaceholder } from "@/components/lobby/PagePlaceholder";

export const Route = createFileRoute("/rooms/$roomId/voice")({
  beforeLoad: ({ params }) => {
    if (!VOICE_ROOMS_ENABLED) throw redirect({ to: "/rooms/$roomId", params });
  },
  head: () => ({
    meta: [
      { title: "Voice room | Apex Chat Date" },
      { name: "description", content: "Talk live with the room." },
      { property: "og:title", content: "Voice room | Apex Chat Date" },
      { property: "og:description", content: "Talk live with the room." },
    ],
  }),
  component: () => <PagePlaceholder title="Voice room" description="Talk live with the room." />,
});
