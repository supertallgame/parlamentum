import { sql } from "@/lib/db";
import { id } from "@/lib/ids";
import { FIELD_POSITIONS, type FieldPosition } from "@/lib/positions";

export type TeamMember = {
  id: string;
  country: string;
  display_name: string;
  slot_kind: "position" | "unassigned";
  position: string | null;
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
  return sql<TeamMember>(
    `select id, country, display_name, slot_kind, position
     from team_members where country = $1
     order by
       case when slot_kind = 'position' then 0 else 1 end,
       position nulls last,
       display_name`,
    [country],
  );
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

  const members = await sql<TeamMember>(
    `select id, country, display_name, slot_kind, position
     from team_members where id = $1 and country = $2`,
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
