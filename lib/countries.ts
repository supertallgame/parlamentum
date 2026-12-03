import { NATION_COLORS } from "@/lib/colors";

/**
 * Cup nations with an official color (must be from NATION_COLORS).
 * Names should match the live Parlamentum state name when known.
 * Includes starter list + nations that have already enlisted.
 */
export const CUP_NATIONS = [
  // Starter seeds (region nicknames kept for selects; enlisted use exact in-game names)
  { name: "Vermont", color: "#10b981" }, // emerald
  { name: "Illinois", color: "#6366f1" }, // indigo
  { name: "Wisconsin", color: "#0ea5e9" }, // sky
  { name: "Indonesia", color: "#f97316" }, // orange (align with RIT; Chiapas keeps red)
  { name: "Türkiye", color: "#f43f5e" }, // rose
  { name: "Kanata", color: "#dc2626" }, // crimson
  { name: "Germany", color: "#eab308" }, // gold
  { name: "Italy", color: "#166534" }, // forest
  { name: "Mexico", color: "#84cc16" }, // lime
  { name: "Malaya", color: "#f59e0b" }, // amber
  { name: "Texas", color: "#1e3a8a" }, // navy
  { name: "California", color: "#8b5cf6" }, // violet
  // Enlisted (exact in-game state names)
  { name: "Great Republic of Delaware", color: "#1e3a8a" }, // navy
  { name: "The Republic of Northern Islands", color: "#06b6d4" }, // cyan (Greenland+Baffin union)
  { name: "Greenland", color: "#06b6d4" }, // cyan (legacy alias → Northern Islands)
  { name: "The Republic Of Northern Mexico", color: "#eab308" }, // gold
  { name: "Republica de Lebron", color: "#8b5cf6" }, // violet (devonfan; was Santa Catarina)
  { name: "Santa Catarina", color: "#8b5cf6" }, // violet (legacy alias)
  { name: "República Zapatista de Chiapas", color: "#ef4444" }, // red (keep)
  { name: "Republik Indonesia Timur", color: "#f97316" }, // orange (was crimson; too close to Chiapas)
  { name: "Republic of Baffin Island", color: "#06b6d4" }, // absorbed into Northern Islands
  { name: "Baffin Island", color: "#06b6d4" }, // legacy alias → Northern Islands
  { name: "Federation of Masraya", color: "#f59e0b" }, // amber
  { name: "Pernambuco", color: "#84cc16" }, // lime (was gold; clash with Northern Mexico)
  { name: "República Federativa de Minas Gerais", color: "#6366f1" }, // indigo (was lime; clash with Pernambuco)
  { name: "REPÚBLICA DE MÁLAGA-CÁDIZ", color: "#f43f5e" }, // rose (was gold; clash with Northern Mexico)
  { name: "Republic of Delaware", color: "#1e3a8a" }, // navy (older name)
] as const;

export const CUP_COUNTRIES = CUP_NATIONS.map((n) => n.name);

export type CupCountry = (typeof CUP_COUNTRIES)[number];

const OFFICIAL_BY_LOWER = new Map(
  CUP_NATIONS.map((n) => [n.name.toLowerCase(), n.color as string]),
);

/** Alternate spellings / prior names that share a Cup color. */
const COLOR_ALIASES: Record<string, string> = {
  greenland: "The Republic of Northern Islands",
  "the republic of northern islands": "The Republic of Northern Islands",
  "republic of baffin island": "The Republic of Northern Islands",
  "baffin island": "The Republic of Northern Islands",
  "republic of delaware": "Great Republic of Delaware",
  "great republic of delaware": "Great Republic of Delaware",
  malaya: "Federation of Masraya",
  "federation of masraya": "Federation of Masraya",
  "republica zapatista de chiapas": "República Zapatista de Chiapas",
  "republik indonesia timur": "Republik Indonesia Timur",
  indonesia: "Republik Indonesia Timur",
  pernambuco: "Pernambuco",
  "república federativa de minas gerais": "República Federativa de Minas Gerais",
  "republica federativa de minas gerais": "República Federativa de Minas Gerais",
  "minas gerais": "República Federativa de Minas Gerais",
  "santa catarina": "Republica de Lebron",
  "republica de lebron": "Republica de Lebron",
  "república de málaga-cádiz": "REPÚBLICA DE MÁLAGA-CÁDIZ",
  "republica de malaga-cadiz": "REPÚBLICA DE MÁLAGA-CÁDIZ",
  "malaga-cadiz": "REPÚBLICA DE MÁLAGA-CÁDIZ",
  "málaga-cádiz": "REPÚBLICA DE MÁLAGA-CÁDIZ",
};

export function isCupCountry(value: string): value is CupCountry {
  return (CUP_COUNTRIES as readonly string[]).includes(value);
}

/** Official nation color when the country is in the Cup registry. */
export function officialCountryColor(country: string): string | null {
  const key = country.trim().toLowerCase();
  if (!key) return null;
  const direct = OFFICIAL_BY_LOWER.get(key);
  if (direct) return direct;
  const aliasTarget = COLOR_ALIASES[key];
  if (aliasTarget) return OFFICIAL_BY_LOWER.get(aliasTarget.toLowerCase()) ?? null;
  return null;
}

/** All registry names (for selects), plus any extras passed in. */
export function mergeCountryNames(...extra: (string | null | undefined)[]) {
  const set = new Set<string>([...CUP_COUNTRIES]);
  for (const e of extra) {
    if (e && e.trim()) set.add(e.trim());
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

/** Sanity: every official color is in the palette. */
export function assertNationColorsValid(): void {
  const allowed = new Set(NATION_COLORS.map((c) => c.hex.toLowerCase()));
  for (const n of CUP_NATIONS) {
    if (!allowed.has(n.color.toLowerCase())) {
      throw new Error(`Invalid nation color for ${n.name}: ${n.color}`);
    }
  }
}
