import { err, json } from "@/lib/api";
import { clearCookie, getPlayerSession, publicPlayer } from "@/lib/auth";
import { PLAYER_COOKIE } from "@/lib/constants";

export async function GET() {
  const player = await getPlayerSession();
  if (!player) {
    await clearCookie(PLAYER_COOKIE);
    return err("Not signed in", 401);
  }
  return json({
    player: publicPlayer(player),
    revision: `${player.id}:${player.username}:${player.country}:${player.color}:${player.invite_code}`,
  });
}
