import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";
import { kickoffTerminal, loadMatch, persistAdvance } from "@/lib/match-runtime";
import type { TerminalState } from "@/lib/terminal-match";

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

  const match = await loadMatch(matchId);
  if (!match) return err("Match not found", 404);

  if (action === "start") {
    if (match.status === "live") return err("Already live");

    const players = await sql<{
      id: string;
      username: string;
      country: string | null;
    }>(`select id, username, country from players where country in ($1, $2)`, [
      match.home_country,
      match.away_country,
    ]);

    const humans = players
      .filter((p) => p.country)
      .map((p) => ({
        playerId: p.id,
        username: p.username,
        country: p.country!,
        side: (p.country === match.home_country ? "home" : "away") as
          | "home"
          | "away",
      }));

    await kickoffTerminal(
      matchId,
      match.home_country,
      match.away_country,
      humans,
    );
    return json({ ok: true, status: "live", mode: "terminal" });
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

  // tick — advance wall clock
  if (match.status !== "live") return err("Match is not live");
  if (!match.terminal_state) return err("Match has no terminal state");

  const res = await persistAdvance(
    matchId,
    match.home_country,
    match.away_country,
    match.home_score,
    match.away_score,
    match.terminal_state as TerminalState,
    true,
  );

  return json({
    ok: true,
    minute: res.minute,
    homeScore: res.homeScore,
    awayScore: res.awayScore,
    status: res.finished ? "finished" : "live",
    events: res.newLog,
  });
}
