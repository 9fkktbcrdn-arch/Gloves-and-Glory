import { SummaryClient } from "./SummaryClient";

export default async function SummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SummaryClient gameId={id} />;
}
