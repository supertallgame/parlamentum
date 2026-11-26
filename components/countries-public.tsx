"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ColoredName,
  CountryColorLegend,
} from "@/components/country-color-legend";

type NationCard = {
  name: string;
  slug: string;
  color: string;
  president: string | null;
  profile: {
    tagline: string;
    summary: string;
    region: string;
    style: string;
  };
  squadSize: number;
  fieldFilled: number;
  avgOverall: number | null;
  record: { played: number; won: number; drawn: number; lost: number };
};

export function CountriesPublic() {
  const [nations, setNations] = useState<NationCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const res = await fetch("/api/countries");
        const data = await res.json().catch(() => null);
        if (stop) return;
        if (!res.ok) {
          setError(data?.error || "Could not load countries");
          setLoading(false);
          return;
        }
        setNations(data.nations || []);
        setError("");
      } catch {
        if (!stop) setError("Could not load countries");
      } finally {
        if (!stop) setLoading(false);
      }
    }
    void load();
    return () => {
      stop = true;
    };
  }, []);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            Parlamentum Cup
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-4xl text-white">
            Nations
          </h1>
          <p className="max-w-2xl text-sm text-white/65">
            Every country that has enlisted for the Cup. Open a nation for its
            story, squad, stats, and recent results.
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
            <Link href="/players">Players</Link>
          </Button>
          <Button
            asChild
            className="bg-emerald-500 text-black hover:bg-emerald-400"
          >
            <Link href="/register">Register a country</Link>
          </Button>
        </div>
      </header>

      {loading && (
        <p className="text-sm text-white/50">Loading enlisted nations…</p>
      )}
      {error && !loading && (
        <p className="rounded-xl border border-rose-400/30 bg-rose-950/40 px-4 py-3 text-sm text-rose-100">
          {error}
        </p>
      )}

      {!loading && !error && nations.length === 0 && (
        <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-6 text-white/60">
          No countries have enlisted yet. Presidents can register from the home
          page.
        </p>
      )}

      {!loading && nations.length > 0 && (
        <>
          <div className="space-y-2 rounded-xl border border-white/10 bg-black/25 px-4 py-3">
            <p className="text-xs uppercase tracking-wider text-white/45">
              {nations.length} enlisted · nation colors
            </p>
            <CountryColorLegend
              entries={nations.map((n) => ({ name: n.name, color: n.color }))}
            />
          </div>

          <ul className="grid gap-4 sm:grid-cols-2">
            {nations.map((n) => (
              <li key={n.slug}>
                <Link
                  href={`/countries/${n.slug}`}
                  className="group block h-full rounded-xl border border-white/10 bg-black/30 p-5 transition hover:border-white/25 hover:bg-black/45"
                  style={{ borderColor: `${n.color}55` }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p
                        className="text-xs uppercase tracking-[0.2em]"
                        style={{ color: n.color }}
                      >
                        {n.profile.region}
                      </p>
                      <h2
                        className="font-[family-name:var(--font-fraunces)] text-2xl leading-tight"
                        style={{ color: n.color }}
                      >
                        {n.name}
                      </h2>
                      <p className="text-sm text-white/55">{n.profile.tagline}</p>
                    </div>
                    <span
                      className="mt-1 inline-block size-4 shrink-0 rounded-full border border-white/30"
                      style={{ backgroundColor: n.color }}
                      aria-hidden
                    />
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-white/75">
                    {n.profile.summary}
                  </p>

                  <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-white/40">
                        Squad
                      </dt>
                      <dd className="font-mono text-white">{n.squadSize}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-white/40">
                        XI filled
                      </dt>
                      <dd className="font-mono text-white">
                        {n.fieldFilled}/11
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-white/40">
                        Avg OVR
                      </dt>
                      <dd className="font-mono text-emerald-300">
                        {n.avgOverall ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] uppercase tracking-wider text-white/40">
                        W–D–L
                      </dt>
                      <dd className="font-mono text-white">
                        {n.record.won}–{n.record.drawn}–{n.record.lost}
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-4 text-xs text-white/45">
                    {n.president ? (
                      <>
                        President{" "}
                        <ColoredName name={n.president} color={n.color} />
                      </>
                    ) : (
                      "President TBA"
                    )}
                    <span className="ml-2 text-white/30">·</span>
                    <span className="ml-2 text-white/55 group-hover:text-white/80">
                      Open nation →
                    </span>
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
