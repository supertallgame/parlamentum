import { NATION_COLORS, normalizeNationColor } from "@/lib/colors";
import { CUP_NATIONS, officialCountryColor } from "@/lib/countries";
import { sql } from "@/lib/db";
import { isPrivateCountry } from "@/lib/private-fixture";
import { isSecretCountry } from "@/lib/secret-fixture";

/** Deterministic palette pick when a nation has no official color / players. */
export function fallbackCountryColor(country: string): string {
  const official = officialCountryColor(country);
  if (official) return official;
  const name = (country || "").trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return NATION_COLORS[hash % NATION_COLORS.length]!.hex;
}

/**
 * Resolve one color per country:
 * 1) official Cup registry color
 * 2) else mode of player.color for that country
 * 3) else stable palette hash
 */
export async function colorsForCountries(
  countries: string[],
): Promise<Record<string, string>> {
  const unique = [
    ...new Set(
      countries.map((c) => c.trim()).filter((c) => c.length > 0),
    ),
  ];
  const out: Record<string, string> = {};
  for (const c of unique) out[c] = fallbackCountryColor(c);
  if (unique.length === 0) return out;

  const needPlayers = unique.filter((c) => !officialCountryColor(c));
  if (needPlayers.length === 0) return out;

  const placeholders = needPlayers.map((_, i) => `$${i + 1}`).join(", ");
  const rows = await sql<{ country: string; color: string; n: string }>(
    `select country, color, count(*)::text as n
     from players
     where country in (${placeholders})
     group by country, color
     order by country, count(*) desc`,
    needPlayers,
  );

  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.country)) continue;
    seen.add(row.country);
    out[row.country] = normalizeNationColor(row.color || out[row.country]!);
  }
  return out;
}

export async function colorForCountry(country: string): Promise<string> {
  const map = await colorsForCountries([country]);
  return map[country.trim()] || fallbackCountryColor(country);
}

/**
 * Push official Cup registry colors onto player rows that mismatch.
 * Skips secret/private fixture countries.
 */
export async function syncOfficialPlayerColors(): Promise<number> {
  let updated = 0;
  for (const nation of CUP_NATIONS) {
    if (isSecretCountry(nation.name) || isPrivateCountry(nation.name)) {
      continue;
    }
    const rows = await sql<{ id: string }>(
      `update players
       set color = $1
       where lower(country) = lower($2)
         and lower(coalesce(color, '')) <> lower($1)
       returning id`,
      [nation.color, nation.name],
    );
    updated += rows.length;
  }
  return updated;
}
