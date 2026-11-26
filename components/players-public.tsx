"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { PlayerStatsView } from "@/components/player-stats-view";
import type { PlayerStats } from "@/lib/stats";
import { SelectField } from "@/components/ui/select-field";
import { Input } from "@/components/ui/input";
import {
  ColoredName,
  CountryColorLegend,
} from "@/components/country-color-legend";
import { officialCountryColor } from "@/lib/countries";

type SortMode = "name-asc" | "name-desc" | "ovr-desc" | "ovr-asc";

type PublicPlayer = {
  id: string;
  username: string;
  country: string | null;
  color: string;
  stats: PlayerStats;
};

export function PlayersPublic() {
  const [players, setPlayers] = useState<PublicPlayer[]>([]);
  const [nations, setNations] = useState<string[]>([]);
  const [countryFilter, setCountryFilter] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("name-asc");
  const [ovrMin, setOvrMin] = useState("");

  const countries = useMemo(() => {
    const set = new Set<string>(nations);
    for (const p of players) {
      if (p.country) set.add(p.country);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [players, nations]);

  const countryLegend = useMemo(() => {
    const counts = new Map<string, Map<string, number>>();
    for (const p of players) {
      if (!p.country) continue;
      const byColor = counts.get(p.country) || new Map<string, number>();
      byColor.set(p.color, (byColor.get(p.color) || 0) + 1);
      counts.set(p.country, byColor);
    }
    return countries.map((name) => {
      const official = officialCountryColor(name);
      if (official) return { name, color: official };
      const byColor = counts.get(name);
      let color = "#10b981";
      if (byColor && byColor.size > 0) {
        color = [...byColor.entries()].sort((a, b) => b[1] - a[1])[0]![0];
      }
      return { name, color };
    });
  }, [players, countries]);

  const filteredPlayers = useMemo(() => {
    const q = nameQuery.trim().toLowerCase();
    const minOvr = ovrMin.trim() === "" ? null : Number(ovrMin);
    let list = players.filter((p) => {
      if (countryFilter && (p.country || "") !== countryFilter) return false;
      if (q && !p.username.toLowerCase().includes(q)) return false;
      if (
        minOvr != null &&
        Number.isFinite(minOvr) &&
        (p.stats?.overall ?? 0) < minOvr
      ) {
        return false;
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      if (sortMode === "name-asc") return a.username.localeCompare(b.username);
      if (sortMode === "name-desc") return b.username.localeCompare(a.username);
      if (sortMode === "ovr-asc") {
        return (a.stats?.overall ?? 0) - (b.stats?.overall ?? 0);
      }
      return (b.stats?.overall ?? 0) - (a.stats?.overall ?? 0);
    });
    return list;
  }, [players, countryFilter, nameQuery, sortMode, ovrMin]);

  const loadPlayers = useCallback(async () => {
    const res = await fetch("/api/players");
    const data = await res.json();
    if (res.ok) {
      setPlayers(data.players || []);
      setNations(data.countries || []);
    }
  }, []);

  useEffect(() => {
    void loadPlayers();
  }, [loadPlayers]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            Parlamentum Cup
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-4xl text-white">
            Players
          </h1>
          <p className="max-w-2xl text-sm text-white/65">
            Browse every footballer and their card. Stats are set by admins
            only — no pay-to-win upgrades.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-transparent text-white"
          >
            <Link href="/">Home</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-transparent text-white"
          >
            <Link href="/countries">Nations</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-transparent text-white"
          >
            <Link href="/help">How does it work</Link>
          </Button>
          <Button asChild className="bg-emerald-500 text-black hover:bg-emerald-400">
            <Link href="/player">Player desk</Link>
          </Button>
        </div>
      </header>

      <div className="grid gap-3 rounded-xl border border-white/10 bg-black/30 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs text-white/55">
          Country
          <SelectField
            className="h-10 w-full"
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
          >
            <option value="">All countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/55">
          Name
          <Input
            value={nameQuery}
            onChange={(e) => setNameQuery(e.target.value)}
            placeholder="Search A–Z…"
            className="h-10 bg-black/20"
            maxLength={32}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/55">
          Min overall
          <Input
            type="number"
            min={1}
            max={99}
            value={ovrMin}
            onChange={(e) => setOvrMin(e.target.value)}
            placeholder="e.g. 70"
            className="h-10 bg-black/20 font-mono"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/55">
          Sort
          <SelectField
            className="h-10 w-full"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
          >
            <option value="name-asc">Name A → Z</option>
            <option value="name-desc">Name Z → A</option>
            <option value="ovr-desc">Overall high → low</option>
            <option value="ovr-asc">Overall low → high</option>
          </SelectField>
        </label>
      </div>

      <div className="space-y-2 rounded-xl border border-white/10 bg-black/25 px-4 py-3">
        <p className="text-xs uppercase tracking-wider text-white/45">
          Country colors
        </p>
        <CountryColorLegend entries={countryLegend} />
        <p className="text-xs text-white/40">
          Player names use their nation color so you can tell who is who.
        </p>
      </div>

      <p className="text-xs text-white/40">
        Showing {filteredPlayers.length} of {players.length} players
      </p>

      <ul className="grid gap-4 sm:grid-cols-2">
        {filteredPlayers.map((p) => (
          <li
            key={p.id}
            className="flex flex-col gap-3 rounded-xl border border-white/10 bg-black/30 p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full px-2 py-0.5 text-xs font-medium text-black"
                style={{ backgroundColor: p.color }}
              >
                {p.country || "—"}
              </span>
              <ColoredName
                name={p.username}
                color={p.color}
                className="font-medium"
              />
              <span className="font-mono text-xs text-emerald-300">
                OVR {p.stats?.overall ?? 70}
              </span>
            </div>
            <PlayerStatsView stats={p.stats} />
          </li>
        ))}
      </ul>
      {players.length === 0 && (
        <p className="text-sm text-white/50">No players yet.</p>
      )}
      {players.length > 0 && filteredPlayers.length === 0 && (
        <p className="text-sm text-white/50">
          No players match these filters.
        </p>
      )}
    </main>
  );
}
