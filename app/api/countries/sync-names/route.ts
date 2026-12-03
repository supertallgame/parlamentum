import { err, json } from "@/lib/api";
import {
  absorbCountryInto,
  renameCountryEverywhere,
} from "@/lib/country-rename";
import {
  ENLISTED_REGION_SEEDS,
  fetchRegionState,
} from "@/lib/parlamentum-live";
import { listEnlistedCountryNames } from "@/lib/country-public";

const UNITED_NORTHERN = "The Republic of Northern Islands";

/**
 * Compare enlisted Cup countries to live Parlamentum state names
 * for known region seeds, and apply renames when they diverge.
 */
export async function POST() {
  const hasLiveToken = Boolean(process.env.PARLAMENTUM_TOKEN?.trim());

  const enlisted = await listEnlistedCountryNames();
  const enlistedLower = new Map(enlisted.map((n) => [n.toLowerCase(), n]));
  const checks: {
    slug: string;
    liveName: string | null;
    matchedCup: string | null;
    action: "ok" | "rename" | "missing" | "unlinked" | "absorb";
  }[] = [];
  const renames: { from: string; to: string; updated: Record<string, number> }[] =
    [];
  const absorbs: {
    from: string;
    into: string;
    deletedPresidents: number;
    updated: Record<string, number>;
  }[] = [];

  // Confirmed live renames (applied even if a seed slug is missing).
  // Cup-pinned names stay as branded labels even when a region seed differs.
  const confirmed: { from: string; to: string }[] = [
    { from: "Santa Catarina", to: "República Iberoamericana" },
    { from: "Republica de Lebron", to: "República Iberoamericana" },
    {
      from: "Federação Brasileira de Santa Catarina",
      to: "República Iberoamericana",
    },
    { from: "Greenland", to: UNITED_NORTHERN },
    {
      from: "Great Republic of Delaware",
      to: "Great People's Republic of Delaware",
    },
    { from: "Pernambuco", to: "União Federal Nordestina" },
    {
      from: "REPÚBLICA DE MÁLAGA-CÁDIZ",
      to: "República Federal de Iberia",
    },
  ];
  const pinnedCupNames = new Set(
    ["República Iberoamericana", UNITED_NORTHERN].map((n) => n.toLowerCase()),
  );
  for (const row of confirmed) {
    const hasFrom = enlistedLower.has(row.from.toLowerCase());
    const hasTo = enlistedLower.has(row.to.toLowerCase());
    if (hasFrom && !hasTo) {
      const { updated } = await renameCountryEverywhere(row.from, row.to);
      enlistedLower.delete(row.from.toLowerCase());
      enlistedLower.set(row.to.toLowerCase(), row.to);
      renames.push({ from: row.from, to: row.to, updated });
    }
  }

  // Absorbed states: fold into the survivor and drop their president row.
  const absorbInto: { from: string; into: string }[] = [
    { from: "Republic of Baffin Island", into: UNITED_NORTHERN },
    { from: "Baffin Island", into: UNITED_NORTHERN },
  ];
  for (const row of absorbInto) {
    if (!enlistedLower.has(row.from.toLowerCase())) continue;
    // Survivor must exist (or be created by a rename above).
    if (!enlistedLower.has(row.into.toLowerCase())) {
      // If only the absorbed name is enlisted, rename it instead of deleting.
      const { updated } = await renameCountryEverywhere(row.from, row.into);
      enlistedLower.delete(row.from.toLowerCase());
      enlistedLower.set(row.into.toLowerCase(), row.into);
      renames.push({ from: row.from, to: row.into, updated });
      continue;
    }
    const result = await absorbCountryInto(row.from, row.into);
    enlistedLower.delete(row.from.toLowerCase());
    absorbs.push({
      from: row.from,
      into: row.into,
      deletedPresidents: result.deletedPresidents,
      updated: result.updated,
    });
    checks.push({
      slug: "ca-baffin-island",
      liveName: row.into,
      matchedCup: row.from,
      action: "absorb",
    });
  }

  if (!hasLiveToken) {
    return json({
      ok: true,
      enlistedBefore: enlisted,
      checks,
      renames,
      absorbs,
      liveSkipped: true,
    });
  }

  for (const seed of ENLISTED_REGION_SEEDS) {
    const live = await fetchRegionState(seed.slug);
    const liveName = live?.stateName?.trim() || null;
    if (!liveName) {
      checks.push({
        slug: seed.slug,
        liveName: null,
        matchedCup: null,
        action: "missing",
      });
      continue;
    }

    const exact = enlistedLower.get(liveName.toLowerCase());
    if (exact) {
      checks.push({
        slug: seed.slug,
        liveName,
        matchedCup: exact,
        action: "ok",
      });
      continue;
    }

    // Find a Cup country that aliases this region but doesn't match live name
    let matchedCup: string | null = null;
    for (const alias of seed.aliases) {
      const cup = enlistedLower.get(alias.toLowerCase());
      if (cup) {
        matchedCup = cup;
        break;
      }
    }
    // Also: Cup name equals region name while state was renamed
    if (!matchedCup && live?.regionName) {
      const byRegion = enlistedLower.get(live.regionName.toLowerCase());
      if (byRegion) matchedCup = byRegion;
    }

    if (!matchedCup) {
      checks.push({
        slug: seed.slug,
        liveName,
        matchedCup: null,
        action: "unlinked",
      });
      continue;
    }

    if (matchedCup.toLowerCase() === liveName.toLowerCase()) {
      checks.push({
        slug: seed.slug,
        liveName,
        matchedCup,
        action: "ok",
      });
      continue;
    }

    // Avoid colliding with another enlisted president country
    if (enlistedLower.has(liveName.toLowerCase())) {
      checks.push({
        slug: seed.slug,
        liveName,
        matchedCup,
        action: "unlinked",
      });
      continue;
    }

    // Do not overwrite Cup-pinned brand names from region seed drift.
    if (pinnedCupNames.has(matchedCup.toLowerCase())) {
      checks.push({
        slug: seed.slug,
        liveName,
        matchedCup,
        action: "ok",
      });
      continue;
    }

    const { updated } = await renameCountryEverywhere(matchedCup, liveName);
    enlistedLower.delete(matchedCup.toLowerCase());
    enlistedLower.set(liveName.toLowerCase(), liveName);
    renames.push({ from: matchedCup, to: liveName, updated });
    checks.push({
      slug: seed.slug,
      liveName,
      matchedCup,
      action: "rename",
    });
  }

  return json({
    ok: true,
    enlistedBefore: enlisted,
    checks,
    renames,
    absorbs,
  });
}

export async function GET() {
  if (!process.env.PARLAMENTUM_TOKEN?.trim()) {
    return err("Parlamentum token not configured", 503);
  }
  const enlisted = await listEnlistedCountryNames();
  const checks = [];
  for (const seed of ENLISTED_REGION_SEEDS) {
    const live = await fetchRegionState(seed.slug);
    checks.push({
      slug: seed.slug,
      aliases: seed.aliases,
      regionName: live?.regionName ?? null,
      liveState: live?.stateName ?? null,
      cupHit:
        seed.aliases.find((a) =>
          enlisted.some((e) => e.toLowerCase() === a.toLowerCase()),
        ) ?? null,
    });
  }
  return json({ enlisted, checks });
}
