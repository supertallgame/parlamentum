import { err, json } from "@/lib/api";
import {
  getPlayerSession,
  loginPlayerById,
  publicPlayer,
} from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { getMatchByInviteToken } from "@/lib/match-public";

type Ctx = { params: Promise<{ token: string }> };

/**
 * Auto-sign-in as the secret match tester when the invite link is opened.
 * Possessing the invite token is the credential.
 */
export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const { token } = await ctx.params;
  if (!token || token.length < 8) return err("Invalid invite", 404);

  const rows = await sql<{
    id: string;
    is_secret: boolean;
    tester_player_id: string | null;
    home_country: string;
  }>(
    `select id, coalesce(is_secret, false) as is_secret, tester_player_id, home_country
     from matches where invite_token = $1 limit 1`,
    [token],
  );
  const row = rows[0];
  if (!row || !row.is_secret) return err("Match not found", 404);
  if (!row.tester_player_id) {
    return err("This secret match has no tester seat", 409);
  }

  // Keep country on the home side for lineup placement.
  await sql(`update players set country = $1 where id = $2`, [
    row.home_country,
    row.tester_player_id,
  ]);

  const existing = await getPlayerSession();
  if (existing?.id === row.tester_player_id) {
    const match = await getMatchByInviteToken(token, {
      playerId: existing.id,
      advance: false,
    });
    return json({
      ok: true,
      player: publicPlayer(existing),
      match,
    });
  }

  const player = await loginPlayerById(row.tester_player_id);
  const match = await getMatchByInviteToken(token, {
    playerId: player.id,
    advance: false,
  });
  return json({
    ok: true,
    player: publicPlayer(player),
    match,
  });
}
