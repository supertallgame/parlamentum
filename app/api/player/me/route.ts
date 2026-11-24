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
  const pub = publicPlayer(player);
  return json({
    player: pub,
    revision: `${player.id}:${player.username}:${player.country}:${player.color}:${player.overall}:${player.stat_pace}:${player.stat_shooting}:${player.stat_passing}:${player.stat_dribbling}:${player.stat_defending}:${player.stat_physical}`,
  });
}
