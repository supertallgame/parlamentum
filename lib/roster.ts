import { BENCH_MAX } from "@/lib/constants";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";
import { FIELD_POSITIONS, type FieldPosition } from "@/lib/positions";

export type TeamMember = {
  id: string;
  country: string;
  display_name: string;
  slot_kind: "position" | "bench";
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

export async function listRoster(country: string): Promise<TeamMember[]> {
  return sql<TeamMember>(
    `select id, country, display_name, slot_kind, position
     from team_members where country = $1
     order by
       case when slot_kind = 'position' then 0 else 1 end,
       position nulls last,
       created_at`,
    [country],
  );
}

export async function addMember(
  country: string,
  displayName: string,
): Promise<TeamMember> {
  const name = displayName.trim();
  if (name.length < 2 || name.length > 32) {
    throw new Error("Name must be 2–32 characters");
  }
  const dup = await sql<{ id: string }>(
    `select id from team_members
     where country = $1 and lower(display_name) = lower($2)`,
    [country, name],
  );
  if (dup[0]) throw new Error("That name is already on the roster");

  const bench = await sql<{ n: string }>(
    `select count(*)::text as n from team_members
     where country = $1 and slot_kind = 'bench'`,
    [country],
  );
  const field = await sql<{ n: string }>(
    `select count(*)::text as n from team_members
     where country = $1 and slot_kind = 'position'`,
    [country],
  );
  // New players start on the bench if room; otherwise require an open field slot later
  const benchCount = Number(bench[0]?.n || 0);
  if (benchCount >= BENCH_MAX) {
    throw new Error(`Bench is full (max ${BENCH_MAX}). Free a spot first.`);
  }

  const memberId = id("tm");
  await sql(
    `insert into team_members (id, country, display_name, slot_kind, position)
     values ($1, $2, $3, 'bench', null)`,
    [memberId, country, name],
  );
  void field;
  const rows = await sql<TeamMember>(
    `select id, country, display_name, slot_kind, position from team_members where id = $1`,
    [memberId],
  );
  return rows[0]!;
}

export async function assignPosition(
  country: string,
  memberId: string,
  position: FieldPosition | null,
): Promise<void> {
  if (await countryHasLiveMatch(country)) {
    throw new Error("Cannot move players while a match is live for your country");
  }

  const members = await sql<TeamMember>(
    `select id, country, display_name, slot_kind, position
     from team_members where id = $1 and country = $2`,
    [memberId, country],
  );
  const member = members[0];
  if (!member) throw new Error("Player not on your roster");

  if (position === null) {
    // Move to bench
    const bench = await sql<{ n: string }>(
      `select count(*)::text as n from team_members
       where country = $1 and slot_kind = 'bench' and id <> $2`,
      [country, memberId],
    );
    if (Number(bench[0]?.n || 0) >= BENCH_MAX) {
      throw new Error(`Bench is full (max ${BENCH_MAX})`);
    }
    await sql(
      `update team_members set slot_kind = 'bench', position = null where id = $1`,
      [memberId],
    );
    return;
  }

  if (!FIELD_POSITIONS.includes(position)) {
    throw new Error("Invalid position");
  }

  const occupant = await sql<TeamMember>(
    `select id, country, display_name, slot_kind, position from team_members
     where country = $1 and position = $2 and id <> $3`,
    [country, position, memberId],
  );
  const comingFromBench = member.slot_kind === "bench";
  if (occupant[0] && !comingFromBench) {
    // Field→field displace: occupant goes to bench (+1)
    const bench = await sql<{ n: string }>(
      `select count(*)::text as n from team_members
       where country = $1 and slot_kind = 'bench'`,
      [country],
    );
    if (Number(bench[0]?.n || 0) >= BENCH_MAX) {
      throw new Error(
        `Bench is full (max ${BENCH_MAX}). Clear a spot before displacing someone.`,
      );
    }
  }

  if (occupant[0]) {
    await sql(
      `update team_members set slot_kind = 'bench', position = null where id = $1`,
      [occupant[0].id],
    );
  }

  await sql(
    `update team_members set slot_kind = 'position', position = $1 where id = $2`,
    [position, memberId],
  );
}

export async function removeMember(country: string, memberId: string) {
  if (await countryHasLiveMatch(country)) {
    throw new Error("Cannot change the roster while a match is live");
  }
  await sql(`delete from team_members where id = $1 and country = $2`, [
    memberId,
    country,
  ]);
}
