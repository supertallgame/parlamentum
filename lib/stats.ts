/** Player attributes — all default to 70 until an admin tunes them. */

export const STAT_KEYS = [
  "pace",
  "shooting",
  "passing",
  "dribbling",
  "defending",
  "physical",
] as const;

export type StatKey = (typeof STAT_KEYS)[number];

export type PlayerStats = {
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  overall: number;
};

export type ActionKind =
  | "short_pass"
  | "long_ball"
  | "dribble"
  | "recycle"
  | "lay_off";

/** Success odds never hit 100% or collapse to ~1%. */
export const SUCCESS_FLOOR = 0.12;
export const SUCCESS_CEILING = 0.86;

export const DEFAULT_STAT = 70;

export const DEFAULT_STATS: PlayerStats = {
  pace: DEFAULT_STAT,
  shooting: DEFAULT_STAT,
  passing: DEFAULT_STAT,
  dribbling: DEFAULT_STAT,
  defending: DEFAULT_STAT,
  physical: DEFAULT_STAT,
  overall: DEFAULT_STAT,
};

export function clampStat(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return DEFAULT_STAT;
  return Math.max(1, Math.min(99, Math.round(n)));
}

export function computeOverall(
  stats: Omit<PlayerStats, "overall"> | PlayerStats,
): number {
  const sum = STAT_KEYS.reduce((acc, key) => acc + clampStat(stats[key]), 0);
  return Math.round(sum / STAT_KEYS.length);
}

export function normalizeStats(
  partial?: Partial<Record<StatKey, unknown>> | null,
): PlayerStats {
  const base = {
    pace: clampStat(partial?.pace ?? DEFAULT_STAT),
    shooting: clampStat(partial?.shooting ?? DEFAULT_STAT),
    passing: clampStat(partial?.passing ?? DEFAULT_STAT),
    dribbling: clampStat(partial?.dribbling ?? DEFAULT_STAT),
    defending: clampStat(partial?.defending ?? DEFAULT_STAT),
    physical: clampStat(partial?.physical ?? DEFAULT_STAT),
  };
  return { ...base, overall: computeOverall(base) };
}

export function actorStatForAction(
  stats: PlayerStats,
  action: ActionKind,
): number {
  switch (action) {
    case "short_pass":
      return stats.passing;
    case "long_ball":
      return Math.round(stats.passing * 0.6 + stats.physical * 0.4);
    case "dribble":
      return Math.round(stats.dribbling * 0.7 + stats.pace * 0.3);
    case "recycle":
      return Math.round(stats.passing * 0.35 + stats.physical * 0.65);
    case "lay_off":
      return stats.passing;
    default:
      return stats.overall;
  }
}

/**
 * Base action rate tuned by the actor's relevant attribute and the
 * opposing team's overall (stronger opposition pulls the % down).
 * Even even matchups keep a bit of friction so 70-vs-70 is not free.
 */
export function effectiveSuccessRate(
  baseRate: number,
  actorStat: number,
  enemyTeamOverall: number,
): number {
  const skill = (clampStat(actorStat) - DEFAULT_STAT) * 0.004;
  const pressure = (clampStat(enemyTeamOverall) - DEFAULT_STAT) * 0.0045;
  const matchFriction = 0.04;
  const raw = baseRate + skill - pressure - matchFriction;
  return Math.min(SUCCESS_CEILING, Math.max(SUCCESS_FLOOR, raw));
}

export function statsFromDbRow(row: {
  stat_pace?: number | null;
  stat_shooting?: number | null;
  stat_passing?: number | null;
  stat_dribbling?: number | null;
  stat_defending?: number | null;
  stat_physical?: number | null;
  overall?: number | null;
}): PlayerStats {
  return normalizeStats({
    pace: row.stat_pace ?? DEFAULT_STAT,
    shooting: row.stat_shooting ?? DEFAULT_STAT,
    passing: row.stat_passing ?? DEFAULT_STAT,
    dribbling: row.stat_dribbling ?? DEFAULT_STAT,
    defending: row.stat_defending ?? DEFAULT_STAT,
    physical: row.stat_physical ?? DEFAULT_STAT,
  });
}

export const STAT_LABELS: Record<StatKey, string> = {
  pace: "Pace",
  shooting: "Shooting",
  passing: "Passing",
  dribbling: "Dribbling",
  defending: "Defending",
  physical: "Physical",
};
