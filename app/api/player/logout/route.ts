import { err, json } from "@/lib/api";
import { clearCookie, getPlayerSession } from "@/lib/auth";
import { PLAYER_COOKIE } from "@/lib/constants";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const player = await getPlayerSession();
    if (player) {
      await sql(`update players set session_token = null where id = $1`, [
        player.id,
      ]);
    }
    await clearCookie(PLAYER_COOKIE);
    return json({ ok: true });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Logout failed", 400);
  }
}
