import { json } from "@/lib/api";
import { getPlayerSession, publicPlayer } from "@/lib/auth";

/** Session probe used by older clients; prefer /api/player/me. */
export async function GET() {
  const player = await getPlayerSession();
  if (!player) return json({ player: null });
  return json({ player: publicPlayer(player) });
}
