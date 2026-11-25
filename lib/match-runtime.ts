import { sql } from "@/lib/db";
import { id } from "@/lib/ids";
import { FIELD_POSITIONS, type FieldPosition } from "@/lib/positions";
import { statsFromDbRow, type PlayerStats } from "@/lib/stats";
import {
  advanceTerminal,
  createTerminalState,
  type StatsLookup,
  type TerminalState,
} from "@/lib/terminal-match";

export async function loadMatch(matchId: string) {
  const rows = await sql<{
    id: string;
    home_country: string;
    away_country: string;
    status: string;
    home_score: number;
    away_score: number;
    minute: number;
    terminal_state: TerminalState | null;
  }>(
    `select id, home_country, away_country, status, home_score, away_score, minute, terminal_state
     from matches where id = $1`,
    [matchId],
  );
  return rows[0] ?? null;
}

export async function persistAdvance(
  matchId: string,
  home: string,
  away: string,
  homeScore: number,
  awayScore: number,
  state: TerminalState,
  appendLog: boolean,
) {
  const res = advanceTerminal({
    matchId,
    home,
    away,
    homeScore,
    awayScore,
    state,
  });

  await sql(
    `update matches set minute = $1, home_score = $2, away_score = $3,
     status = $4, ended_at = case when $4 = 'finished' then now() else ended_at end,
     terminal_state = $5::jsonb
     where id = $6`,
    [
      res.minute,
      res.homeScore,
      res.awayScore,
      res.finished ? "finished" : "live",
      JSON.stringify(res.state),
      matchId,
    ],
  );

  if (appendLog) {
    for (const line of res.newLog) {
      await sql(
        `insert into match_events (id, match_id, minute, body) values ($1, $2, $3, $4)`,
        [id("evt"), matchId, line.minute, line.body],
      );
    }
  }

  return res;
}

async function rosterMap(
  country: string,
): Promise<Partial<Record<FieldPosition, string>>> {
  const rows = await sql<{ display_name: string; position: string }>(
    `select display_name, position from team_members
     where country = $1 and slot_kind = 'position' and position is not null`,
    [country],
  );
  const out: Partial<Record<FieldPosition, string>> = {};
  for (const r of rows) {
    if ((FIELD_POSITIONS as readonly string[]).includes(r.position)) {
      out[r.position as FieldPosition] = r.display_name;
    }
  }
  return out;
}

async function statsLookupForCountries(
  countries: string[],
): Promise<StatsLookup> {
  const rows = await sql<{
    id: string;
    username: string;
    stat_pace: number;
    stat_shooting: number;
    stat_passing: number;
    stat_dribbling: number;
    stat_defending: number;
    stat_physical: number;
    overall: number;
  }>(
    `select id, username, stat_pace, stat_shooting, stat_passing,
            stat_dribbling, stat_defending, stat_physical, overall
     from players where country = $1 or country = $2`,
    [countries[0] ?? "", countries[1] ?? countries[0] ?? ""],
  );
  const byPlayerId: Record<string, PlayerStats> = {};
  const byUsername: Record<string, PlayerStats> = {};
  for (const row of rows) {
    const stats = statsFromDbRow(row);
    byPlayerId[row.id] = stats;
    byUsername[row.username.toLowerCase()] = stats;
  }
  return { byPlayerId, byUsername };
}

export async function kickoffTerminal(
  matchId: string,
  home: string,
  away: string,
  humans: {
    playerId: string;
    username: string;
    country: string;
    side: "home" | "away";
    stats?: PlayerStats;
  }[],
  opts?: {
    /**
     * SECRET TEST ONLY — one player drives every seat as tester1… with Home/Away tags.
     * Never pass this for real cup matches.
     */
    testControlAll?: { playerId: string; stats: PlayerStats } | null;
    /** PRIVATE 1v1 ONLY — admin Home vs player Away (or solo admin both). */
    privateDual?: {
      homeAdminId: string;
      awayPlayerId: string | null;
      stats: PlayerStats;
      solo?: boolean;
    } | null;
  },
) {
  const roster = {
    home: await rosterMap(home),
    away: await rosterMap(away),
  };
  const statsLookup = await statsLookupForCountries([home, away]);
  const withStats = humans.map((h) => ({
    ...h,
    stats: h.stats ?? statsLookup.byPlayerId[h.playerId],
  }));
  const state = createTerminalState({
    matchId,
    home,
    away,
    humans: withStats,
    roster:
      opts?.testControlAll || opts?.privateDual ? undefined : roster,
    statsLookup,
    // Stats are snapshotted onto each seat here — mid-match upgrades do not apply.
    testControlAll: opts?.testControlAll ?? null,
    privateDual: opts?.privateDual ?? null,
  });
  await sql(
    `update matches set status = 'live', started_at = now(), ended_at = null,
     home_score = 0, away_score = 0, minute = 0, terminal_state = $2::jsonb
     where id = $1`,
    [matchId, JSON.stringify(state)],
  );
  await sql(`delete from match_events where match_id = $1`, [matchId]);
  for (const line of state.log) {
    await sql(
      `insert into match_events (id, match_id, minute, body) values ($1, $2, $3, $4)`,
      [id("evt"), matchId, line.minute, line.body],
    );
  }
  return state;
}
