import { json } from "@/lib/api";
import { goldTowardPlayer } from "@/lib/bonus";
import { sql } from "@/lib/db";
import {
  isPrivateCountry,
  PRIVATE_AWAY,
  PRIVATE_HOME,
} from "@/lib/private-fixture";
import { isSecretCountry, SECRET_AWAY, SECRET_HOME } from "@/lib/secret-fixture";

function isHiddenCountry(country: string | null | undefined) {
  return isSecretCountry(country) || isPrivateCountry(country);
}

/** Public directory of cup players (stats visible, no codes). */
export async function GET() {
  const players = await sql<{
    id: string;
    username: string;
    country: string | null;
    color: string;
    overall: number;
    stat_pace: number;
    stat_shooting: number;
    stat_passing: number;
    stat_dribbling: number;
    stat_defending: number;
    stat_physical: number;
  }>(
    `select id, username, country, color,
            coalesce(overall, 70) as overall,
            coalesce(stat_pace, 70) as stat_pace,
            coalesce(stat_shooting, 70) as stat_shooting,
            coalesce(stat_passing, 70) as stat_passing,
            coalesce(stat_dribbling, 70) as stat_dribbling,
            coalesce(stat_defending, 70) as stat_defending,
            coalesce(stat_physical, 70) as stat_physical
     from players
     where coalesce(country, '') not in ($1, $2, $3, $4)
     order by country nulls last, username`,
    [SECRET_HOME, SECRET_AWAY, PRIVATE_HOME, PRIVATE_AWAY],
  );

  // Enlisted nations from accepted presidents — even with 0 players.
  const nations = await sql<{ country: string }>(
    `select distinct country from presidents
     where country is not null and trim(country) <> ''
     order by country`,
  );

  const countrySet = new Set<string>();
  for (const n of nations) {
    if (!isHiddenCountry(n.country)) countrySet.add(n.country);
  }
  for (const p of players) {
    if (p.country && !isHiddenCountry(p.country)) countrySet.add(p.country);
  }
  const countries = [...countrySet].sort((a, b) => a.localeCompare(b));

  const out = [];
  for (const p of players) {
    if (isHiddenCountry(p.country)) continue;
    const gold = await goldTowardPlayer(p.id);
    out.push({
      id: p.id,
      username: p.username,
      country: p.country,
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
      bonus: {
        acceptedGold: gold.accepted,
        pendingGold: gold.pending,
        remainingGold: gold.remaining,
        capped: gold.remaining < 25,
      },
    });
  }

  return json({ players: out, countries });
}
