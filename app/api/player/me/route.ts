import { json } from "@/lib/api";
import {
  clearCookie,
  getPlayerSession,
  playerHasPresidentRole,
  publicPlayer,
} from "@/lib/auth";
import { PLAYER_COOKIE } from "@/lib/constants";

/** Anonymous probe — always 200 so browsers don't log a 401 for guests. */
export async function GET() {
  const player = await getPlayerSession();
  if (!player) {
    await clearCookie(PLAYER_COOKIE);
    return json({ player: null, revision: "", alsoPresident: false });
  }
  const pub = publicPlayer(player);
  const alsoPresident = await playerHasPresidentRole(player.username);
  return json({
    player: pub,
    alsoPresident,
    revision: `${player.id}:${player.username}:${player.country}:${player.color}:${player.overall}:${player.stat_pace}:${player.stat_shooting}:${player.stat_passing}:${player.stat_dribbling}:${player.stat_defending}:${player.stat_physical}`,
  });
}
