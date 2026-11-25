"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DUAL_SOFT_FORMULA,
  PARLAMENTUM_FORMULAS,
  statsFromParlamentum,
} from "@/lib/parlamentum-stats";
import { STAT_LABELS, type PlayerStats } from "@/lib/stats";
import { PlayerStatsView } from "@/components/player-stats-view";

type Props = {
  onApply: (stats: PlayerStats) => void;
};

export function AdminStatCalculator({ onApply }: Props) {
  const [education, setEducation] = useState("70");
  const [economy, setEconomy] = useState("70");
  const [strength, setStrength] = useState("70");

  const result = useMemo(
    () =>
      statsFromParlamentum({
        education: Number(education),
        economy: Number(economy),
        strength: Number(strength),
      }),
    [education, economy, strength],
  );

  return (
    <div className="space-y-4 rounded-xl border border-sky-400/25 bg-sky-950/20 p-4">
      <div>
        <p className="text-xs uppercase tracking-wider text-sky-200/80">
          Parlamentum → Cup calculator
        </p>
        <p className="mt-1 text-sm text-white/60">
          Paste a citizen&apos;s real Strength / Education / Economy. Singles
          (PAS / DRI / PHY) map 1:1 then clamp. Duals (PAC / SHO / DEF) soft-map
          each side then take a geometric mean — one inflated stat alone won&apos;t
          hit 99. Apply fills the account form below.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs text-white/55">
          Education
          <Input
            type="number"
            min={0}
            value={education}
            onChange={(e) => setEducation(e.target.value)}
            className="bg-black/30 font-mono"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/55">
          Economy
          <Input
            type="number"
            min={0}
            value={economy}
            onChange={(e) => setEconomy(e.target.value)}
            className="bg-black/30 font-mono"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/55">
          Strength
          <Input
            type="number"
            min={0}
            value={strength}
            onChange={(e) => setStrength(e.target.value)}
            className="bg-black/30 font-mono"
          />
        </label>
      </div>

      <div className="space-y-2 rounded-lg border border-white/10 bg-black/25 px-3 py-2">
        <p className="font-mono text-[11px] text-sky-100/80">
          {DUAL_SOFT_FORMULA}
        </p>
        <ul className="space-y-1.5 text-xs text-white/55">
          {PARLAMENTUM_FORMULAS.map((f) => (
            <li key={f.key} className="font-mono leading-snug">
              <span className="text-sky-200/90">{STAT_LABELS[f.key]}</span>
              {" = "}
              <span className="text-white/75">{f.formula}</span>
              <span className="text-amber-200/80"> = {result[f.key]}</span>
            </li>
          ))}
        </ul>
      </div>

      <PlayerStatsView stats={result} />

      <Button
        type="button"
        className="bg-sky-400 text-black hover:bg-sky-300"
        onClick={() => onApply(result)}
      >
        Apply to account form (OVR {result.overall})
      </Button>
    </div>
  );
}
