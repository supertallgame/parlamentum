import { json } from "@/lib/api";
import { getPlayerSession } from "@/lib/auth";
import { listMatches } from "@/lib/match-public";

/** Public read of the board — never advances / writes match state. */
export async function GET() {
  const player = await getPlayerSession();
  const matches = await listMatches({
    playerId: player?.id ?? null,
    advance: false,
  });
  return json({ matches });
}
