import { err, json } from "@/lib/api";
import { renameCountryEverywhere } from "@/lib/country-rename";
import {
  ENLISTED_REGION_SEEDS,
  fetchRegionState,
} from "@/lib/parlamentum-live";
import { listEnlistedCountryNames } from "@/lib/country-public";

/**
 * Compare enlisted Cup countries to live Parlamentum state names
 * for known region seeds, and apply renames when they diverge.
 */
export async function POST() {
  if (!process.env.PARLAMENTUM_TOKEN?.trim()) {
    return err("Parlamentum token not configured", 503);
  }

  const enlisted = await listEnlistedCountryNames();
  const enlistedLower = new Map(enlisted.map((n) => [n.toLowerCase(), n]));
  const checks: {
    slug: string;
    liveName: string | null;
    matchedCup: string | null;
    action: "ok" | "rename" | "missing" | "unlinked";
  }[] = [];
  const renames: { from: string; to: string; updated: Record<string, number> }[] =
    [];

  // Confirmed live renames (applied even if a seed slug is missing).
  const confirmed: { from: string; to: string }[] = [
    { from: "Santa Catarina", to: "Republica de Lebron" },
    { from: "Baffin Island", to: "Republic of Baffin Island" },
  ];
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
      cupHit: seed.aliases.find((a) =>
        enlisted.some((e) => e.toLowerCase() === a.toLowerCase()),
      ) ?? null,
    });
  }
  return json({ enlisted, checks });
}
