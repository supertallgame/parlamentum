import { sql } from "@/lib/db";
import { id } from "@/lib/ids";
import { FIELD_POSITIONS, type FieldPosition } from "@/lib/positions";
import { DEFAULT_STATS, type PlayerStats } from "@/lib/stats";

export type TeamMember = {
  id: string;
  country: string;
  display_name: string;
  slot_kind: "position" | "unassigned";
  position: string | null;
  stats: PlayerStats;
};

export async function countryHasLiveMatch(country: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    `select id from matches
     where status = 'live' and (home_country = $1 or away_country = $1)
     limit 1`,
    [country],
  );
  return !!rows[0];
}

/** Pull nation players into the unassigned pool if they aren't on the roster yet. */
export async function syncCountryPlayers(country: string): Promise<void> {
  // Legacy bench rows become the unassigned list
  await sql(
    `update team_members set slot_kind = 'unassigned', position = null
     where country = $1 and slot_kind = 'bench'`,
    [country],
  );

  const players = await sql<{ username: string }>(
    `select username from players where country = $1 order by username`,
    [country],
  );
  for (const p of players) {
    const existing = await sql<{ id: string }>(
      `select id from team_members
       where country = $1 and lower(display_name) = lower($2)`,
      [country, p.username],
    );
    if (existing[0]) continue;
    await sql(
      `insert into team_members (id, country, display_name, slot_kind, position)
       values ($1, $2, $3, 'unassigned', null)`,
      [id("tm"), country, p.username],
    );
  }
}

export async function listRoster(country: string): Promise<TeamMember[]> {
  await syncCountryPlayers(country);
  const rows = await sql<{
    id: string;
    country: string;
    display_name: string;
    slot_kind: "position" | "unassigned";
    position: string | null;
    stat_pace: number | null;
    stat_shooting: number | null;
    stat_passing: number | null;
    stat_dribbling: number | null;
    stat_defending: number | null;
    stat_physical: number | null;
    overall: number | null;
  }>(
    `select tm.id, tm.country, tm.display_name, tm.slot_kind, tm.position,
            p.stat_pace, p.stat_shooting, p.stat_passing,
            p.stat_dribbling, p.stat_defending, p.stat_physical, p.overall
     from team_members tm
     left join players p
       on p.country = tm.country and lower(p.username) = lower(tm.display_name)
     where tm.country = $1
     order by
       case when tm.slot_kind = 'position' then 0 else 1 end,
       tm.position nulls last,
       tm.display_name`,
    [country],
  );
  return rows.map((r) => ({
    id: r.id,
    country: r.country,
    display_name: r.display_name,
    slot_kind: r.slot_kind,
    position: r.position,
    stats: {
      pace: r.stat_pace ?? DEFAULT_STATS.pace,
      shooting: r.stat_shooting ?? DEFAULT_STATS.shooting,
      passing: r.stat_passing ?? DEFAULT_STATS.passing,
      dribbling: r.stat_dribbling ?? DEFAULT_STATS.dribbling,
      defending: r.stat_defending ?? DEFAULT_STATS.defending,
      physical: r.stat_physical ?? DEFAULT_STATS.physical,
      overall: r.overall ?? DEFAULT_STATS.overall,
    },
  }));
}

/**
 * Place on a field position, or return to the unassigned list (position = null).
 * Displacing someone sends them back to the list.
 * Locked while the country has a live match.
 */
export async function assignPosition(
  country: string,
  memberId: string,
  position: FieldPosition | null,
): Promise<void> {
  if (await countryHasLiveMatch(country)) {
    throw new Error(
      "Cannot change positions while a match is live for your country",
    );
  }

  const members = await sql<{ id: string }>(
    `select id from team_members where id = $1 and country = $2`,
    [memberId, country],
  );
  const member = members[0];
  if (!member) throw new Error("Player not on your list");

  if (position === null) {
    await sql(
      `update team_members set slot_kind = 'unassigned', position = null where id = $1`,
      [memberId],
    );
    return;
  }

  if (!FIELD_POSITIONS.includes(position)) {
    throw new Error("Invalid position");
  }

  // Whoever held this spot goes back to the unassigned list
  await sql(
    `update team_members set slot_kind = 'unassigned', position = null
     where country = $1 and position = $2 and id <> $3`,
    [country, position, memberId],
  );

  await sql(
    `update team_members set slot_kind = 'position', position = $1 where id = $2`,
    [position, memberId],
  );
}
