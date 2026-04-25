import { LiveGameClient } from "@/components/live/LiveGameClient";

export default async function GameTrackPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div style={{ height: "calc(100dvh - 84px - env(safe-area-inset-top))" }}>
      <LiveGameClient gameId={id} mode="track" />
    </div>
  );
}
