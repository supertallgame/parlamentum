import { MatchRoom } from "@/components/match-room";

type Props = { params: Promise<{ id: string }> };

export default async function MatchPage({ params }: Props) {
  const { id } = await params;
  return <MatchRoom matchId={id} />;
}
