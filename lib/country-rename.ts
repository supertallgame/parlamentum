import { officialCountryColor } from "@/lib/countries";
import { sql } from "@/lib/db";

/** Rename a Cup country everywhere it appears in the DB. */
export async function renameCountryEverywhere(
  from: string,
  to: string,
): Promise<{ updated: Record<string, number> }> {
  const oldName = from.trim();
  const newName = to.trim();
  if (!oldName || !newName || oldName === newName) {
    return { updated: {} };
  }

  const presidents = await sql<{ id: string }>(
    `update presidents set country = $1 where country = $2 returning id`,
    [newName, oldName],
  );
  const players = await sql<{ id: string }>(
    `update players set country = $1 where country = $2 returning id`,
    [newName, oldName],
  );
  const team = await sql<{ id: string }>(
    `update team_members set country = $1 where country = $2 returning id`,
    [newName, oldName],
  );
  const apps = await sql<{ id: string }>(
    `update applications set country = $1 where country = $2 returning id`,
    [newName, oldName],
  );
  const home = await sql<{ id: string }>(
    `update matches set home_country = $1 where home_country = $2 returning id`,
    [newName, oldName],
  );
  const away = await sql<{ id: string }>(
    `update matches set away_country = $1 where away_country = $2 returning id`,
    [newName, oldName],
  );

  const color = officialCountryColor(newName);
  let colored = 0;
  if (color) {
    const rows = await sql<{ id: string }>(
      `update players set color = $1
       where lower(country) = lower($2)
         and lower(coalesce(color,'')) <> lower($1)
       returning id`,
      [color, newName],
    );
    colored = rows.length;
  }

  return {
    updated: {
      presidents: presidents.length,
      players: players.length,
      team_members: team.length,
      applications: apps.length,
      matches_home: home.length,
      matches_away: away.length,
      player_colors: colored,
    },
  };
}

/**
 * Fold an absorbed Cup country into a survivor (union / annexation).
 * Moves players, squad, apps, and matches; deletes the absorbed president.
 * No-op when the absorbed name is not enlisted.
 */
export async function absorbCountryInto(
  absorbed: string,
  into: string,
): Promise<{ updated: Record<string, number>; deletedPresidents: number }> {
  const from = absorbed.trim();
  const to = into.trim();
  if (!from || !to || from.toLowerCase() === to.toLowerCase()) {
    return { updated: {}, deletedPresidents: 0 };
  }

  const players = await sql<{ id: string }>(
    `update players set country = $1 where country = $2 returning id`,
    [to, from],
  );
  const team = await sql<{ id: string }>(
    `update team_members set country = $1 where country = $2 returning id`,
    [to, from],
  );
  const apps = await sql<{ id: string }>(
    `update applications set country = $1 where country = $2 returning id`,
    [to, from],
  );
  const home = await sql<{ id: string }>(
    `update matches set home_country = $1 where home_country = $2 returning id`,
    [to, from],
  );
  const away = await sql<{ id: string }>(
    `update matches set away_country = $1 where away_country = $2 returning id`,
    [to, from],
  );

  const removed = await sql<{ id: string }>(
    `delete from presidents where country = $1 returning id`,
    [from],
  );

  const color = officialCountryColor(to);
  let colored = 0;
  if (color) {
    const rows = await sql<{ id: string }>(
      `update players set color = $1
       where lower(country) = lower($2)
         and lower(coalesce(color,'')) <> lower($1)
       returning id`,
      [color, to],
    );
    colored = rows.length;
  }

  return {
    deletedPresidents: removed.length,
    updated: {
      players: players.length,
      team_members: team.length,
      applications: apps.length,
      matches_home: home.length,
      matches_away: away.length,
      player_colors: colored,
    },
  };
}
