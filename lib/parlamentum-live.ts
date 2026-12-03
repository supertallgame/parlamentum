/**
 * Live Parlamentum lookups (needs PARLAMENTUM_TOKEN on the host).
 * Used to keep Cup country names aligned with in-game state names.
 */

export type LiveRegionState = {
  regionSlug: string;
  regionName: string;
  stateId: string | null;
  stateName: string | null;
  stateColor: string | null;
};

const DEFAULT_BASE = "https://parlamentum.org";

/** Region seeds for currently enlisted Cup nations. */
export const ENLISTED_REGION_SEEDS: {
  slug: string;
  /** Cup / president country names that historically mapped here. */
  aliases: string[];
}[] = [
  {
    slug: "us-delaware",
    aliases: [
      "Great People's Republic of Delaware",
      "Great Republic of Delaware",
      "Republic of Delaware",
      "Delaware",
    ],
  },
  {
    slug: "br-santa-catarina",
    aliases: [
      "República Iberoamericana",
      "Republica de Lebron",
      "Santa Catarina",
    ],
  },
  {
    slug: "mx-chiapas",
    aliases: ["República Zapatista de Chiapas", "Republica Zapatista de Chiapas"],
  },
  {
    slug: "my-kuala-lumpur",
    aliases: ["Federation of Masraya", "Malaya"],
  },
  {
    slug: "my-selangor",
    aliases: ["Federation of Masraya", "Malaya"],
  },
  {
    slug: "gl-sermersooq-qaasuitsup",
    aliases: [
      "The Republic of Northern Islands",
      "Greenland",
      "Republic of Baffin Island",
      "Baffin Island",
    ],
  },
  {
    slug: "ca-baffin-island",
    aliases: [
      "The Republic of Northern Islands",
      "Republic of Baffin Island",
      "Baffin Island",
      "Greenland",
    ],
  },
  {
    slug: "br-pernambuco",
    aliases: ["União Federal Nordestina", "Pernambuco"],
  },
  {
    slug: "br-minas-gerais",
    aliases: ["República Federativa de Minas Gerais", "Minas Gerais"],
  },
  {
    slug: "mx-nuevo-leon",
    aliases: ["The Republic Of Northern Mexico", "Northern Mexico"],
  },
  {
    slug: "id-papua",
    aliases: ["Republik Indonesia Timur", "Indonesia Timur"],
  },
  {
    slug: "es-malaga-cadiz",
    aliases: [
      "República Federal de Iberia",
      "REPÚBLICA DE MÁLAGA-CÁDIZ",
      "Málaga-Cádiz",
    ],
  },
];

function apiBase(): string {
  return (process.env.PARLAMENTUM_API_BASE || DEFAULT_BASE).replace(/\/$/, "");
}

function authHeaders(): HeadersInit | null {
  const token = process.env.PARLAMENTUM_TOKEN?.trim();
  if (!token) return null;
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
    "User-Agent": "ParlamentumCup/1.0",
  };
}

export async function fetchRegionState(
  slug: string,
): Promise<LiveRegionState | null> {
  const headers = authHeaders();
  if (!headers) return null;
  try {
    const res = await fetch(`${apiBase()}/api/regions/${encodeURIComponent(slug)}`, {
      headers,
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      name?: string;
      slug?: string;
      state?: { id?: string; name?: string; color?: string } | null;
    };
    return {
      regionSlug: data.slug || slug,
      regionName: data.name || slug,
      stateId: data.state?.id ?? null,
      stateName: data.state?.name ?? null,
      stateColor: data.state?.color ?? null,
    };
  } catch {
    return null;
  }
}

/** Pull live state names for enlisted region seeds. */
export async function liveEnlistedStates(): Promise<LiveRegionState[]> {
  const out: LiveRegionState[] = [];
  const seen = new Set<string>();
  for (const seed of ENLISTED_REGION_SEEDS) {
    const row = await fetchRegionState(seed.slug);
    if (!row?.stateName) continue;
    const key = row.stateName.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

/**
 * Map a Cup country name → live in-game state name when an alias seed matches.
 * Returns null if unchanged or unknown.
 */
export async function resolveLiveCountryName(
  cupCountry: string,
): Promise<string | null> {
  const key = cupCountry.trim().toLowerCase();
  if (!key) return null;
  for (const seed of ENLISTED_REGION_SEEDS) {
    const aliases = seed.aliases.map((a) => a.toLowerCase());
    if (!aliases.includes(key) && seed.slug !== key) continue;
    const live = await fetchRegionState(seed.slug);
    if (live?.stateName && live.stateName.trim().toLowerCase() !== key) {
      return live.stateName.trim();
    }
    if (live?.stateName) return live.stateName.trim(); // confirm exact
  }
  return null;
}
