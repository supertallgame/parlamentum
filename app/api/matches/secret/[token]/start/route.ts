import { err, json } from "@/lib/api";
import { getPlayerSession } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { getMatchByInviteToken } from "@/lib/match-public";
import { kickoffTerminal } from "@/lib/match-runtime";
import { DEFAULT_STATS, statsFromDbRow } from "@/lib/stats";

type Ctx = { params: Promise<{ token: string }> };

/**
 * Kick off a secret test match. Clock starts only when the signed-in tester
 * presses Start — never on invite creation.
 */
export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const player = await getPlayerSession();
  if (!player) return err("Sign in with your player code first", 401);

  const { token } = await ctx.params;
  if (!token || token.length < 8) return err("Invalid invite", 404);

  const rows = await sql<{
    id: string;
    home_country: string;
    away_country: string;
    status: string;
    is_secret: boolean;
    tester_player_id: string | null;
  }>(
    `select id, home_country, away_country, status,
            coalesce(is_secret, false) as is_secret, tester_player_id
     from matches where invite_token = $1 limit 1`,
    [token],
  );
  const row = rows[0];
  if (!row || !row.is_secret) return err("Match not found", 404);
  if (row.tester_player_id && player.id !== row.tester_player_id) {
    return err("Only the invite tester can start this match", 403);
  }
  if (row.status === "live") {
    const match = await getMatchByInviteToken(token, {
      playerId: player.id,
      advance: false,
    });
    return json({ ok: true, alreadyLive: true, match });
  }
  if (row.status !== "scheduled") {
    return err("This match already finished", 409);
  }

  const statsRows = await sql<{
    stat_pace: number;
    stat_shooting: number;
    stat_passing: number;
    stat_dribbling: number;
    stat_defending: number;
    stat_physical: number;
    overall: number;
  }>(
    `select stat_pace, stat_shooting, stat_passing, stat_dribbling,
            stat_defending, stat_physical, overall
     from players where id = $1`,
    [player.id],
  );
  const stats = statsRows[0]
    ? statsFromDbRow(statsRows[0])
    : DEFAULT_STATS;

  // Put the tester on the home side for the secret fixture.
  await sql(`update players set country = $1 where id = $2`, [
    row.home_country,
    player.id,
  ]);

  await kickoffTerminal(row.id, row.home_country, row.away_country, [
    {
      playerId: player.id,
      username: player.username,
      country: row.home_country,
      side: "home",
      stats,
    },
  ]);

  const match = await getMatchByInviteToken(token, {
    playerId: player.id,
    advance: false,
  });
  return json({ ok: true, match });
}
