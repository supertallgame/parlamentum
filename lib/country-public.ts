import { colorForCountry } from "@/lib/country-color";
import {
  countrySlug,
  profileForCountry,
  resolveCountryNameFromSlug,
  type CountryProfile,
} from "@/lib/country-profiles";
import { sql } from "@/lib/db";
import { isPrivateCountry } from "@/lib/private-fixture";
import { listRoster, type TeamMember } from "@/lib/roster";
import { isSecretCountry } from "@/lib/secret-fixture";
import { DEFAULT_STATS, type PlayerStats } from "@/lib/stats";

export type NationPlayer = {
  id: string;
  username: string;
  color: string;
  stats: PlayerStats;
};

export type NationMatch = {
  id: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  status: string;
  minute: number;
  result: "W" | "D" | "L" | null;
};

export type NationSummary = {
  name: string;
  slug: string;
  color: string;
  president: string | null;
  enlistedAt: string | null;
  profile: CountryProfile;
  squadSize: number;
  fieldFilled: number;
  avgOverall: number | null;
  record: { played: number; won: number; drawn: number; lost: number };
};

export type NationDetail = NationSummary & {
  players: NationPlayer[];
  roster: TeamMember[];
  recentMatches: NationMatch[];
};

function isHidden(country: string) {
  return isSecretCountry(country) || isPrivateCountry(country);
}

export async function listEnlistedCountryNames(): Promise<string[]> {
  const rows = await sql<{ country: string }>(
    `select distinct country from presidents
     where country is not null and trim(country) <> ''
     order by country`,
  );
  return rows.map((r) => r.country).filter((c) => !isHidden(c));
}

async function playerStatsForCountry(country: string): Promise<NationPlayer[]> {
  const rows = await sql<{
    id: string;
    username: string;
    color: string;
    overall: number;
    stat_pace: number;
    stat_shooting: number;
    stat_passing: number;
    stat_dribbling: number;
    stat_defending: number;
    stat_physical: number;
  }>(
    `select id, username, color,
            coalesce(overall, 70) as overall,
            coalesce(stat_pace, 70) as stat_pace,
            coalesce(stat_shooting, 70) as stat_shooting,
            coalesce(stat_passing, 70) as stat_passing,
            coalesce(stat_dribbling, 70) as stat_dribbling,
            coalesce(stat_defending, 70) as stat_defending,
            coalesce(stat_physical, 70) as stat_physical
     from players
     where country = $1
     order by overall desc, username`,
    [country],
  );
  return rows.map((p) => ({
    id: p.id,
    username: p.username,
    color: p.color,
    stats: {
      pace: p.stat_pace,
      shooting: p.stat_shooting,
      passing: p.stat_passing,
      dribbling: p.stat_dribbling,
      defending: p.stat_defending,
      physical: p.stat_physical,
      overall: p.overall,
    },
  }));
}

async function matchRecord(country: string): Promise<{
  record: NationSummary["record"];
  recent: NationMatch[];
}> {
  const rows = await sql<{
    id: string;
    home_country: string;
    away_country: string;
    home_score: number;
    away_score: number;
    status: string;
    minute: number;
  }>(
    `select id, home_country, away_country, home_score, away_score, status, minute
     from matches
     where coalesce(is_secret, false) = false
       and coalesce(is_private, false) = false
       and (home_country = $1 or away_country = $1)
     order by created_at desc
     limit 12`,
    [country],
  );

  let won = 0;
  let drawn = 0;
  let lost = 0;
  const recent: NationMatch[] = [];

  for (const m of rows) {
    const home = m.home_country === country;
    let result: NationMatch["result"] = null;
    if (m.status === "finished") {
      const ours = home ? m.home_score : m.away_score;
      const theirs = home ? m.away_score : m.home_score;
      if (ours > theirs) {
        result = "W";
        won += 1;
      } else if (ours < theirs) {
        result = "L";
        lost += 1;
      } else {
        result = "D";
        drawn += 1;
      }
    }
    recent.push({
      id: m.id,
      home: m.home_country,
      away: m.away_country,
      homeScore: m.home_score,
      awayScore: m.away_score,
      status: m.status,
      minute: m.minute,
      result,
    });
  }

  return {
    record: { played: won + drawn + lost, won, drawn, lost },
    recent,
  };
}

async function buildSummary(country: string): Promise<NationSummary> {
  const presidentRows = await sql<{
    username: string;
    created_at: string;
  }>(
    `select username, created_at::text as created_at
     from presidents where country = $1 limit 1`,
    [country],
  );
  const president = presidentRows[0] ?? null;
  const players = await playerStatsForCountry(country);
  const roster = await listRoster(country);
  const { record } = await matchRecord(country);
  const fieldFilled = roster.filter((m) => m.slot_kind === "position").length;
  const avgOverall =
    players.length > 0
      ? Math.round(
          players.reduce((s, p) => s + (p.stats.overall || DEFAULT_STATS.overall), 0) /
            players.length,
        )
      : null;

  const profile = profileForCountry(country);
  return {
    name: country,
    slug: countrySlug(country),
    color: await colorForCountry(country),
    president: president?.username ?? null,
    enlistedAt: president?.created_at ?? null,
    profile,
    squadSize: Math.max(players.length, roster.length),
    fieldFilled,
    avgOverall,
    record,
  };
}

export async function listNationSummaries(): Promise<NationSummary[]> {
  const names = await listEnlistedCountryNames();
  const out: NationSummary[] = [];
  for (const name of names) {
    out.push(await buildSummary(name));
  }
  return out;
}

export async function getNationDetail(
  slug: string,
): Promise<NationDetail | null> {
  const enlisted = await listEnlistedCountryNames();
  const name = resolveCountryNameFromSlug(slug, enlisted);
  if (!name) return null;
  if (!enlisted.some((n) => n.toLowerCase() === name.toLowerCase())) {
    // Only show nations that actually enlisted (have a president).
    return null;
  }
  const exact =
    enlisted.find((n) => n.toLowerCase() === name.toLowerCase()) ?? name;
  const summary = await buildSummary(exact);
  const players = await playerStatsForCountry(exact);
  const roster = await listRoster(exact);
  const { recent } = await matchRecord(exact);
  return {
    ...summary,
    players,
    roster,
    recentMatches: recent,
  };
}
