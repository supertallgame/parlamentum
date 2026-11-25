import { err, json } from "@/lib/api";
import { getPlayerSession } from "@/lib/auth";

/** Pay-to-win bonuses removed — stats are admin-only. */
export async function GET() {
  const player = await getPlayerSession();
  return json({
    requests: [],
    player: player
      ? { id: player.id, username: player.username }
      : null,
    disabled: true,
    note: "Stat upgrades are admin-only. Pay-to-win bonuses are retired.",
  });
}

export async function POST() {
  return err(
    "Pay-to-win bonuses are retired. Only admins can change player stats.",
    410,
  );
}
