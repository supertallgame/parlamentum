import { NATION_COLORS, normalizeNationColor } from "@/lib/colors";
import { sql } from "@/lib/db";

/** Deterministic palette pick when a nation has no players yet. */
export function fallbackCountryColor(country: string): string {
  const name = (country || "").trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return NATION_COLORS[hash % NATION_COLORS.length]!.hex;
}

/**
 * Resolve one color per country from player accounts (mode of `color`).
 * Falls back to a stable palette hash when nobody is enlisted yet.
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

  const placeholders = unique.map((_, i) => `$${i + 1}`).join(", ");
  const rows = await sql<{ country: string; color: string; n: string }>(
    `select country, color, count(*)::text as n
     from players
     where country in (${placeholders})
     group by country, color
     order by country, count(*) desc`,
    unique,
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
