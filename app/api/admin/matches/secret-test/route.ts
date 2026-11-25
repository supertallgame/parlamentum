import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id, inviteCode } from "@/lib/ids";
import { SECRET_AWAY, SECRET_HOME } from "@/lib/secret-fixture";
import { DEFAULT_STATS } from "@/lib/stats";
import { randomBytes } from "node:crypto";

/**
 * Create a secret bot match for mechanic testing.
 * Stays scheduled until the tester presses Start on the invite page —
 * so the clock does not run while they are offline.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await requireAdmin();
  } catch (e) {
    if (e instanceof Error && e.message.includes("Cross-site")) {
      return err("Cross-site request blocked", 403);
    }
    return err("Not signed in", 401);
  }

  const body = (await req.json().catch(() => ({}))) as {
    username?: string;
  };

  const username = (body.username || "CupTester").trim().slice(0, 32);
  const home = SECRET_HOME;
  const away = SECRET_AWAY;

  // Ensure / reset a dedicated tester player at OVR 70 on every attribute
  let players = await sql<{
    id: string;
    username: string;
    invite_code: string;
  }>(`select id, username, invite_code from players where lower(username) = lower($1)`, [
    username,
  ]);

  let playerId: string;
  let playerCode: string;

  if (players[0]) {
    playerId = players[0].id;
    playerCode = players[0].invite_code;
    await sql(
      `update players set
         country = $1, color = $2,
         stat_pace = $3, stat_shooting = $3, stat_passing = $3,
         stat_dribbling = $3, stat_defending = $3, stat_physical = $3,
         overall = $3,
         joined_team_at = coalesce(joined_team_at, now())
       where id = $4`,
      [home, "#10b981", DEFAULT_STATS.overall, playerId],
    );
  } else {
    playerId = id("plr");
    playerCode = inviteCode();
    await sql(
      `insert into players (
         id, username, invite_code, country, color, joined_team_at,
         stat_pace, stat_shooting, stat_passing, stat_dribbling,
         stat_defending, stat_physical, overall
       ) values ($1,$2,$3,$4,$5,now(),$6,$6,$6,$6,$6,$6,$6)`,
      [
        playerId,
        username,
        playerCode,
        home,
        "#10b981",
        DEFAULT_STATS.overall,
      ],
    );
  }

  const matchId = id("mtc");
  const inviteToken = randomBytes(12).toString("hex");

  await sql(
    `insert into matches (
       id, home_country, away_country, status, is_secret, invite_token,
       tester_player_id, home_score, away_score, minute
     ) values ($1, $2, $3, 'scheduled', true, $4, $5, 0, 0, 0)`,
    [matchId, home, away, inviteToken, playerId],
  );

  return json({
    ok: true,
    matchId,
    inviteToken,
    invitePath: `/watch/${inviteToken}`,
    player: {
      id: playerId,
      username,
      invite_code: playerCode,
      country: home,
      stats: DEFAULT_STATS,
    },
    note: "Hidden from the public board. Opening the link signs you in as the tester; press Start when ready. Clock stays at 0' until then.",
  });
}
