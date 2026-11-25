import { colorsForCountries } from "@/lib/country-color";
import { sql } from "@/lib/db";
import { persistAdvance } from "@/lib/match-runtime";
import {
  toPublicTerminal,
  type PublicTerminal,
  type TerminalState,
} from "@/lib/terminal-match";

export type MatchPublic = {
  id: string;
  home: string;
  away: string;
  homeColor: string;
  awayColor: string;
  status: string;
  homeScore: number;
  awayScore: number;
  minute: number;
  events: { minute: number; body: string }[];
  terminal: PublicTerminal | null;
};

async function rowsToPublic(
  matches: {
    id: string;
    home_country: string;
    away_country: string;
    status: string;
    home_score: number;
    away_score: number;
    minute: number;
    terminal_state: TerminalState | null;
  }[],
  playerId: string | null,
  advance: boolean,
  adminId: string | null = null,
): Promise<MatchPublic[]> {
  const out: MatchPublic[] = [];

  for (const m of matches) {
    let status = m.status;
    let homeScore = m.home_score;
    let awayScore = m.away_score;
    let minute = m.minute;
    let state = m.terminal_state;

    if (advance && status === "live" && state) {
      const res = await persistAdvance(
        m.id,
        m.home_country,
        m.away_country,
        homeScore,
        awayScore,
        state,
        true,
      );
      state = res.state;
      homeScore = res.homeScore;
      awayScore = res.awayScore;
      minute = res.minute;
      if (res.finished) status = "finished";
    }

    const events =
      state?.log?.map((l) => ({ minute: l.minute, body: l.body })) ??
      (
        await sql<{ minute: number; body: string }>(
          `select minute, body from match_events where match_id = $1 order by created_at asc`,
          [m.id],
        )
      );

    const colorMap = await colorsForCountries([
      m.home_country,
      m.away_country,
    ]);
    const homeColor = colorMap[m.home_country]!;
    const awayColor = colorMap[m.away_country]!;

    let terminal: PublicTerminal | null =
      state && (status === "live" || status === "finished")
        ? toPublicTerminal({
            state,
            homeScore,
            awayScore,
            playerId,
            adminId,
          })
        : null;

    if (terminal) {
      terminal = {
        ...terminal,
        homeColor,
        awayColor,
        lineup: {
          home: terminal.lineup.home.map((s) => ({ ...s, color: homeColor })),
          away: terminal.lineup.away.map((s) => ({ ...s, color: awayColor })),
        },
      };
    }

    out.push({
      id: m.id,
      home: m.home_country,
      away: m.away_country,
      homeColor,
      awayColor,
      status,
      homeScore,
      awayScore,
      minute,
      events,
      terminal,
    });
  }

  return out;
}

export async function listMatches(opts: {
  playerId?: string | null;
  /** Only when the caller is an authenticated player or admin. */
  advance?: boolean;
}): Promise<MatchPublic[]> {
  const matches = await sql<{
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
     from matches
     where status in ('live', 'scheduled', 'finished')
       and coalesce(is_secret, false) = false
       and coalesce(is_private, false) = false
     order by
       case status when 'live' then 0 when 'scheduled' then 1 else 2 end,
       created_at desc
     limit 20`,
  );

  return rowsToPublic(matches, opts.playerId ?? null, !!opts.advance);
}

/** Load one match by invite token (secret or public). */
export async function getMatchByInviteToken(
  token: string,
  opts: { playerId?: string | null; advance?: boolean } = {},
): Promise<MatchPublic | null> {
  const matches = await sql<{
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
     from matches where invite_token = $1 limit 1`,
    [token],
  );
  if (!matches[0]) return null;
  const [pub] = await rowsToPublic(
    matches,
    opts.playerId ?? null,
    !!opts.advance,
  );
  return pub ?? null;
}

/** Load one non-secret match by id for the focused match room. */
export async function getMatchById(
  matchId: string,
  opts: { playerId?: string | null; advance?: boolean } = {},
): Promise<MatchPublic | null> {
  const matches = await sql<{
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
     from matches
     where id = $1
       and coalesce(is_secret, false) = false
       and coalesce(is_private, false) = false
     limit 1`,
    [matchId],
  );
  if (!matches[0]) return null;
  const [pub] = await rowsToPublic(
    matches,
    opts.playerId ?? null,
    !!opts.advance,
  );
  return pub ?? null;
}

/** Load a private 1v1 match by lobby code (never listed on the public board). */
export async function getMatchByPrivateCode(
  code: string,
  opts: {
    playerId?: string | null;
    adminId?: string | null;
    advance?: boolean;
  } = {},
): Promise<MatchPublic | null> {
  const trimmed = code.trim();
  if (trimmed.length < 4) return null;
  const matches = await sql<{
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
     from matches
     where private_code = $1 and coalesce(is_private, false) = true
     limit 1`,
    [trimmed],
  );
  if (!matches[0]) return null;
  const [pub] = await rowsToPublic(
    matches,
    opts.playerId ?? null,
    !!opts.advance,
    opts.adminId ?? null,
  );
  return pub ?? null;
}
