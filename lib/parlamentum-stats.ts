/**
 * Map real Parlamentum player stats → Cup football attributes.
 *
 * Parlamentum Strength / Education / Economy are uncapped. Cup stats are
 * clamped to 1–99 (FIFA-style). Dual sources use a plain average.
 *
 *   shooting  = education + economy
 *   passing   = economy
 *   dribbling = education
 *   defending = strength + economy
 *   physical  = strength
 *   pace      = strength + education
 */
import {
  clampStat,
  computeOverall,
  type PlayerStats,
} from "@/lib/stats";

export type ParlamentumTriplet = {
  education: number;
  economy: number;
  strength: number;
};

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function avg(...parts: number[]): number {
  return parts.reduce((a, b) => a + b, 0) / parts.length;
}

/** Single or blended Parlamentum value → Cup attribute (1–99). */
export function toCupStat(...parts: number[]): number {
  if (parts.length === 0) return clampStat(0);
  return clampStat(avg(...parts.map(num)));
}

export function statsFromParlamentum(
  input: Partial<ParlamentumTriplet> | null | undefined,
): PlayerStats {
  const education = num(input?.education);
  const economy = num(input?.economy);
  const strength = num(input?.strength);

  const base = {
    pace: toCupStat(strength, education),
    shooting: toCupStat(education, economy),
    passing: toCupStat(economy),
    dribbling: toCupStat(education),
    defending: toCupStat(strength, economy),
    physical: toCupStat(strength),
  };

  return { ...base, overall: computeOverall(base) };
}

export const PARLAMENTUM_FORMULAS: {
  key: keyof Omit<PlayerStats, "overall">;
  label: string;
  sources: string;
  formula: string;
}[] = [
  {
    key: "pace",
    label: "Pace",
    sources: "Strength + Education",
    formula: "round((Strength + Education) / 2) → clamp 1–99",
  },
  {
    key: "shooting",
    label: "Shooting",
    sources: "Education + Economy",
    formula: "round((Education + Economy) / 2) → clamp 1–99",
  },
  {
    key: "passing",
    label: "Passing",
    sources: "Economy",
    formula: "round(Economy) → clamp 1–99",
  },
  {
    key: "dribbling",
    label: "Dribbling",
    sources: "Education",
    formula: "round(Education) → clamp 1–99",
  },
  {
    key: "defending",
    label: "Defending",
    sources: "Strength + Economy",
    formula: "round((Strength + Economy) / 2) → clamp 1–99",
  },
  {
    key: "physical",
    label: "Physical",
    sources: "Strength",
    formula: "round(Strength) → clamp 1–99",
  },
];
