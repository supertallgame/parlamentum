import {
  STAT_KEYS,
  STAT_LABELS,
  type PlayerStats,
  type StatKey,
} from "@/lib/stats";

type Props = {
  stats: PlayerStats;
  compact?: boolean;
  className?: string;
};

export function PlayerStatsView({ stats, compact, className }: Props) {
  if (compact) {
    return (
      <span
        className={
          className ||
          "inline-flex items-center gap-1 rounded-md border border-emerald-400/30 bg-emerald-950/40 px-1.5 py-0.5 font-mono text-[11px] text-emerald-200"
        }
        title={`PAC ${stats.pace} SHO ${stats.shooting} PAS ${stats.passing} DRI ${stats.dribbling} DEF ${stats.defending} PHY ${stats.physical}`}
      >
        OVR {stats.overall}
      </span>
    );
  }

  return (
    <div
      className={
        className ||
        "rounded-xl border border-white/10 bg-black/30 p-4 text-white"
      }
    >
      <div className="flex items-end justify-between gap-3">
        <p className="text-xs uppercase tracking-[0.18em] text-white/45">
          Player card
        </p>
        <p className="font-[family-name:var(--font-fraunces)] text-4xl tabular-nums text-emerald-300">
          {stats.overall}
          <span className="ml-1 text-sm text-emerald-300/70">OVR</span>
        </p>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {STAT_KEYS.map((key: StatKey) => (
          <div
            key={key}
            className="rounded-lg border border-white/10 bg-black/25 px-2 py-2 text-center"
          >
            <p className="text-[10px] uppercase tracking-wider text-white/45">
              {STAT_LABELS[key].slice(0, 3)}
            </p>
            <p className="mt-0.5 font-mono text-lg tabular-nums text-white">
              {stats[key]}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
