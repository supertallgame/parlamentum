import { json } from "@/lib/api";
import { clearCookie, getPlayerSession, publicPlayer } from "@/lib/auth";
import { PLAYER_COOKIE } from "@/lib/constants";

/** Anonymous probe — always 200 so browsers don't log a 401 for guests. */
export async function GET() {
  const player = await getPlayerSession();
  if (!player) {
    await clearCookie(PLAYER_COOKIE);
    return json({ player: null, revision: "" });
  }
  return json({
    player: publicPlayer(player),
    revision: `${player.id}:${player.username}:${player.country}:${player.color}`,
  });
}
