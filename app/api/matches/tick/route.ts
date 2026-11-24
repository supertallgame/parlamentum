import { err, json } from "@/lib/api";
import {
  getAdminSession,
  getPlayerSession,
  getPresidentSession,
} from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { listMatches } from "@/lib/match-public";

/**
 * Authenticated heartbeat: advance live terminal matches, then return board.
 * Home / anonymous viewers use GET /api/matches (read-only).
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const player = await getPlayerSession();
  const admin = await getAdminSession();
  const president = await getPresidentSession();
  if (!player && !admin && !president) {
    return err("Not signed in", 401);
  }

  const matches = await listMatches({
    playerId: player?.id ?? null,
    advance: true,
  });
  return json({ matches });
}
