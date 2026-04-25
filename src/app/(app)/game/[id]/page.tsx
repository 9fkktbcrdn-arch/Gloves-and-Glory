import { LiveGameClient } from "@/components/live/LiveGameClient";
import { ViewerPushPanel } from "@/components/live/ViewerPushPanel";

export default async function GameViewerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div style={{ height: "100%" }}>
      <ViewerPushPanel gameId={id} />
      <LiveGameClient gameId={id} mode="view" />
    </div>
  );
}
