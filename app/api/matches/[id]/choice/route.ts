import { err, json } from "@/lib/api";
import { getAdminSession, getPlayerSession } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";
import { loadMatch, persistAdvance } from "@/lib/match-runtime";
import {
  submitChoice,
  type ChoiceKey,
  type TerminalState,
} from "@/lib/terminal-match";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const player = await getPlayerSession();
  const admin = await getAdminSession();
  if (!player && !admin) return err("Not signed in", 401);

  const { id: matchId } = await ctx.params;
  const body = (await req.json().catch(() => null)) as {
    choice?: string;
  } | null;
  const choice = (body?.choice || "").toUpperCase() as ChoiceKey;
  if (!["A", "B", "C", "D"].includes(choice)) {
    return err("choice must be A, B, C, or D");
  }

  const match = await loadMatch(matchId);
  if (!match) return err("Match not found", 404);
  if (match.status !== "live") return err("Match is not live");
  if (!match.terminal_state) return err("No terminal state");

  // Advance timeouts first
  let state = match.terminal_state as TerminalState;
  let hs = match.home_score;
  let as = match.away_score;
  const warmed = await persistAdvance(
    matchId,
    match.home_country,
    match.away_country,
    hs,
    as,
    state,
    true,
  );
  state = warmed.state;
  hs = warmed.homeScore;
  as = warmed.awayScore;
  if (warmed.finished) {
    return err("Match already finished");
  }

  const result = submitChoice({
    matchId,
    home: match.home_country,
    away: match.away_country,
    homeScore: hs,
    awayScore: as,
    state,
    playerId: player?.id ?? null,
    adminId: admin?.id ?? null,
    choice,
  });
  if ("error" in result) return err(result.error, 400);

  await sql(
    `update matches set minute = $1, home_score = $2, away_score = $3,
     terminal_state = $4::jsonb where id = $5`,
    [
      result.minute,
      result.homeScore,
      result.awayScore,
      JSON.stringify(result.state),
      matchId,
    ],
  );
  for (const line of result.newLog) {
    await sql(
      `insert into match_events (id, match_id, minute, body) values ($1, $2, $3, $4)`,
      [id("evt"), matchId, line.minute, line.body],
    );
  }

  // Continue bot chains after human choice
  const again = await persistAdvance(
    matchId,
    match.home_country,
    match.away_country,
    result.homeScore,
    result.awayScore,
    result.state,
    true,
  );

  return json({
    ok: true,
    minute: again.minute,
    homeScore: again.homeScore,
    awayScore: again.awayScore,
    status: again.finished ? "finished" : "live",
  });
}
