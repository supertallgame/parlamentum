"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ColoredName,
  CountryColorLegend,
} from "@/components/country-color-legend";
import { PlayerStatsView } from "@/components/player-stats-view";
import { FIELD_POSITIONS } from "@/lib/positions";
import type { PlayerStats } from "@/lib/stats";

type RosterRow = {
  id: string;
  display_name: string;
  slot_kind: "position" | "unassigned";
  position: string | null;
  stats: PlayerStats;
};

type NationDetail = {
  name: string;
  slug: string;
  color: string;
  president: string | null;
  enlistedAt: string | null;
  profile: {
    tagline: string;
    summary: string;
    about: string;
    region: string;
    style: string;
  };
  squadSize: number;
  fieldFilled: number;
  avgOverall: number | null;
  record: { played: number; won: number; drawn: number; lost: number };
  players: {
    id: string;
    username: string;
    color: string;
    stats: PlayerStats;
  }[];
  roster: RosterRow[];
  recentMatches: {
    id: string;
    home: string;
    away: string;
    homeScore: number;
    awayScore: number;
    status: string;
    minute: number;
    result: "W" | "D" | "L" | null;
  }[];
};

function formatEnlisted(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Amsterdam",
  });
}

export function CountryDetail({ slug }: { slug: string }) {
  const [nation, setNation] = useState<NationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/countries/${encodeURIComponent(slug)}`);
        const data = await res.json().catch(() => null);
        if (stop) return;
        if (!res.ok) {
          setError(data?.error || "Country not found");
          setNation(null);
          setLoading(false);
          return;
        }
        setNation(data.nation);
        setError("");
      } catch {
        if (!stop) setError("Could not load this country");
      } finally {
        if (!stop) setLoading(false);
      }
    }
    void load();
    return () => {
      stop = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-5xl items-center justify-center px-4">
        <p className="text-sm text-white/50">Loading nation…</p>
      </main>
    );
  }

  if (error || !nation) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-emerald-300/90">
          Parlamentum Cup
        </p>
        <h1 className="font-[family-name:var(--font-fraunces)] text-4xl text-white">
          Country not found
        </h1>
        <p className="text-sm text-white/65">
          {error || "This nation is not enlisted in the Cup."}
        </p>
        <Button asChild className="bg-emerald-500 text-black hover:bg-emerald-400">
          <Link href="/countries">Back to nations</Link>
        </Button>
      </main>
    );
  }

  const field = FIELD_POSITIONS.map((pos) => {
    const holder = nation.roster.find(
      (m) => m.slot_kind === "position" && m.position === pos,
    );
    return { pos, holder };
  });
  const bench = nation.roster.filter((m) => m.slot_kind === "unassigned");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            Parlamentum Cup · {nation.profile.region}
          </p>
          <h1
            className="font-[family-name:var(--font-fraunces)] text-4xl leading-tight sm:text-5xl"
            style={{ color: nation.color }}
          >
            {nation.name}
          </h1>
          <p className="max-w-2xl text-base text-white/70">
            {nation.profile.tagline}
          </p>
          <CountryColorLegend
            className="text-xs"
            entries={[{ name: nation.name, color: nation.color }]}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-transparent text-white"
          >
            <Link href="/countries">All nations</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-transparent text-white"
          >
            <Link href="/players">Players</Link>
          </Button>
          <Button asChild className="bg-emerald-500 text-black hover:bg-emerald-400">
            <Link href="/">Home</Link>
          </Button>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="space-y-4">
          <h2 className="font-[family-name:var(--font-fraunces)] text-2xl text-white">
            About
          </h2>
          <p className="text-sm leading-relaxed text-white/75">
            {nation.profile.summary}
          </p>
          <p className="text-sm leading-relaxed text-white/65">
            {nation.profile.about}
          </p>
          <p className="text-xs uppercase tracking-wider text-white/40">
            Style · {nation.profile.style}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-3 self-start rounded-xl border border-white/10 bg-black/30 p-4 text-sm">
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-white/40">
              President
            </dt>
            <dd className="mt-1 font-medium">
              {nation.president ? (
                <ColoredName name={nation.president} color={nation.color} />
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-white/40">
              Enlisted
            </dt>
            <dd className="mt-1 font-mono text-white/80">
              {formatEnlisted(nation.enlistedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-white/40">
              Squad
            </dt>
            <dd className="mt-1 font-mono text-white">{nation.squadSize}</dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-white/40">
              XI filled
            </dt>
            <dd className="mt-1 font-mono text-white">
              {nation.fieldFilled}/11
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-white/40">
              Avg OVR
            </dt>
            <dd className="mt-1 font-mono text-emerald-300">
              {nation.avgOverall ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-white/40">
              Record
            </dt>
            <dd className="mt-1 font-mono text-white">
              {nation.record.won}–{nation.record.drawn}–{nation.record.lost}
              <span className="ml-1 text-white/40">
                ({nation.record.played} played)
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <section className="space-y-4">
        <h2 className="font-[family-name:var(--font-fraunces)] text-2xl text-white">
          Starting XI
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {field.map(({ pos, holder }) => (
            <li
              key={pos}
              className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-black/25 px-3 py-2"
            >
              <span className="font-mono text-xs text-white/45">{pos}</span>
              <span className="flex min-w-0 flex-1 items-center justify-end gap-2">
                {holder ? (
                  <>
                    <ColoredName
                      name={holder.display_name}
                      color={nation.color}
                      className="truncate text-sm font-medium"
                    />
                    <PlayerStatsView stats={holder.stats} compact />
                  </>
                ) : (
                  <span className="text-sm text-white/35">empty</span>
                )}
              </span>
            </li>
          ))}
        </ul>
        {bench.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm uppercase tracking-wider text-white/45">
              Unassigned / pool
            </h3>
            <ul className="flex flex-wrap gap-2">
              {bench.map((m) => (
                <li
                  key={m.id}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3 py-1 text-sm"
                >
                  <ColoredName name={m.display_name} color={nation.color} />
                  <PlayerStatsView stats={m.stats} compact />
                </li>
              ))}
            </ul>
          </div>
        )}
        {nation.roster.length === 0 && (
          <p className="text-sm text-white/50">
            No squad listed yet. The president can fill positions from the
            president desk.
          </p>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-[family-name:var(--font-fraunces)] text-2xl text-white">
          Player cards
        </h2>
        {nation.players.length === 0 ? (
          <p className="text-sm text-white/50">
            No Cup player accounts linked to this country yet.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {nation.players.map((p) => (
              <li
                key={p.id}
                className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-4"
              >
                <div className="flex items-center gap-2">
                  <ColoredName
                    name={p.username}
                    color={p.color || nation.color}
                    className="font-medium"
                  />
                </div>
                <PlayerStatsView stats={p.stats} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-[family-name:var(--font-fraunces)] text-2xl text-white">
          Recent matches
        </h2>
        {nation.recentMatches.length === 0 ? (
          <p className="text-sm text-white/50">
            No public Cup matches for this nation yet.
          </p>
        ) : (
          <ul className="space-y-2">
            {nation.recentMatches.map((m) => (
              <li key={m.id}>
                <Link
                  href={`/match/${m.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm transition hover:border-white/25"
                >
                  <span className="text-white/80">
                    <ColoredName
                      name={m.home}
                      color={m.home === nation.name ? nation.color : undefined}
                    />{" "}
                    {m.homeScore}–{m.awayScore}{" "}
                    <ColoredName
                      name={m.away}
                      color={m.away === nation.name ? nation.color : undefined}
                    />
                  </span>
                  <span className="flex items-center gap-2 text-xs uppercase tracking-wider text-white/45">
                    {m.result && (
                      <span
                        className={
                          m.result === "W"
                            ? "text-emerald-300"
                            : m.result === "L"
                              ? "text-rose-300"
                              : "text-white/60"
                        }
                      >
                        {m.result}
                      </span>
                    )}
                    {m.status === "live" ? `Live ${m.minute}'` : m.status}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
