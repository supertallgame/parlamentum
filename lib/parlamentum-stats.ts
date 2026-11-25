/**
 * Map real Parlamentum player stats → Cup football attributes.
 *
 * Parlamentum Strength / Education / Economy are uncapped. Cup stats are
 * clamped to 1–99 (FIFA-style).
 *
 * Single sources (passing / dribbling / physical) map 1:1 then clamp.
 * Dual sources (pace / shooting / defending) soft-map each input, then take
 * the geometric mean — both sides must be strong; one huge stat can't carry
 * you to 99 alone.
 *
 *   shooting  = education + economy   (dual)
 *   passing   = economy               (single)
 *   dribbling = education             (single)
 *   defending = strength + economy    (dual)
 *   physical  = strength              (single)
 *   pace      = strength + education  (dual)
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

/** Soft-curve scale: ~70→51, ~100→63, ~150→77, ~200→86, ~300→94 → asymptote 99. */
export const DUAL_SOFT_SCALE = 100;

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

/** Soft-map an uncapped Parlamentum value toward 0–99. */
export function softMapParlamentum(value: number): number {
  return 99 * (1 - Math.exp(-num(value) / DUAL_SOFT_SCALE));
}

/** Single source: round then clamp 1–99. */
export function singleCupStat(value: number): number {
  return clampStat(num(value));
}

/**
 * Dual source: geometric mean of soft-mapped inputs, then clamp 1–99.
 * sqrt(soft(A) * soft(B)) — balance matters more than raw max.
 */
export function dualCupStat(a: number, b: number): number {
  const left = softMapParlamentum(a);
  const right = softMapParlamentum(b);
  return clampStat(Math.sqrt(left * right));
}

export function statsFromParlamentum(
  input: Partial<ParlamentumTriplet> | null | undefined,
): PlayerStats {
  const education = num(input?.education);
  const economy = num(input?.economy);
  const strength = num(input?.strength);

  const base = {
    pace: dualCupStat(strength, education),
    shooting: dualCupStat(education, economy),
    passing: singleCupStat(economy),
    dribbling: singleCupStat(education),
    defending: dualCupStat(strength, economy),
    physical: singleCupStat(strength),
  };

  return { ...base, overall: computeOverall(base) };
}

/** Shared soft curve shown next to dual formulas in the UI. */
export const DUAL_SOFT_FORMULA = "soft(x) = 99 · (1 − e^(−x / 100))";

export const PARLAMENTUM_FORMULAS: {
  key: keyof Omit<PlayerStats, "overall">;
  label: string;
  sources: string;
  /** Human-readable math shown in the calculator / help. */
  formula: string;
  dual: boolean;
}[] = [
  {
    key: "pace",
    label: "Pace",
    sources: "Strength, Education",
    formula: "√( soft(Strength) × soft(Education) ) → clamp 1–99",
    dual: true,
  },
  {
    key: "shooting",
    label: "Shooting",
    sources: "Education, Economy",
    formula: "√( soft(Education) × soft(Economy) ) → clamp 1–99",
    dual: true,
  },
  {
    key: "passing",
    label: "Passing",
    sources: "Economy",
    formula: "round(Economy) → clamp 1–99",
    dual: false,
  },
  {
    key: "dribbling",
    label: "Dribbling",
    sources: "Education",
    formula: "round(Education) → clamp 1–99",
    dual: false,
  },
  {
    key: "defending",
    label: "Defending",
    sources: "Strength, Economy",
    formula: "√( soft(Strength) × soft(Economy) ) → clamp 1–99",
    dual: true,
  },
  {
    key: "physical",
    label: "Physical",
    sources: "Strength",
    formula: "round(Strength) → clamp 1–99",
    dual: false,
  },
];
