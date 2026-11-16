import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";
import { nextMatchBeat } from "@/lib/match-engine";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    await requireAdmin();
  } catch (e) {
    if (e instanceof Error && e.message.includes("Cross-site")) {
      return err("Cross-site request blocked", 403);
    }
    return err("Not signed in", 401);
  }

  const { id: matchId } = await ctx.params;
  const body = (await req.json().catch(() => null)) as {
    action?: "start" | "stop" | "tick";
  } | null;
  const action = body?.action;
  if (action !== "start" && action !== "stop" && action !== "tick") {
    return err("action must be start, stop, or tick");
  }

  const matches = await sql<{
    id: string;
    home_country: string;
    away_country: string;
    status: string;
    home_score: number;
    away_score: number;
    minute: number;
  }>(
    `select id, home_country, away_country, status, home_score, away_score, minute
     from matches where id = $1`,
    [matchId],
  );
  const match = matches[0];
  if (!match) return err("Match not found", 404);

  if (action === "start") {
    if (match.status === "live") return err("Already live");
    await sql(
      `update matches set status = 'live', started_at = now(), ended_at = null,
       home_score = 0, away_score = 0, minute = 0 where id = $1`,
      [matchId],
    );
    await sql(`delete from match_events where match_id = $1`, [matchId]);
    await sql(
      `insert into match_events (id, match_id, minute, body) values ($1, $2, 0, $3)`,
      [
        id("evt"),
        matchId,
        `Kickoff: ${match.home_country} vs ${match.away_country}.`,
      ],
    );
    return json({ ok: true, status: "live" });
  }

  if (action === "stop") {
    await sql(
      `update matches set status = 'finished', ended_at = now(), minute = greatest(minute, 90) where id = $1`,
      [matchId],
    );
    await sql(
      `insert into match_events (id, match_id, minute, body) values ($1, $2, 90, $3)`,
      [
        id("evt"),
        matchId,
        `Match stopped by admin. Final: ${match.home_country} ${match.home_score}–${match.away_score} ${match.away_country}.`,
      ],
    );
    return json({ ok: true, status: "finished" });
  }

  // tick
  if (match.status !== "live") return err("Match is not live");

  const beat = nextMatchBeat({
    minute: match.minute,
    home: match.home_country,
    away: match.away_country,
    homeScore: match.home_score,
    awayScore: match.away_score,
  });

  await sql(
    `update matches set minute = $1, home_score = $2, away_score = $3,
     status = $4, ended_at = case when $4 = 'finished' then now() else ended_at end
     where id = $5`,
    [
      beat.minute,
      beat.homeScore,
      beat.awayScore,
      beat.finished ? "finished" : "live",
      matchId,
    ],
  );
  await sql(
    `insert into match_events (id, match_id, minute, body) values ($1, $2, $3, $4)`,
    [id("evt"), matchId, beat.minute, beat.body],
  );

  return json({
    ok: true,
    minute: beat.minute,
    homeScore: beat.homeScore,
    awayScore: beat.awayScore,
    status: beat.finished ? "finished" : "live",
    event: beat.body,
  });
}
