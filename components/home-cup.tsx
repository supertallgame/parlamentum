"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  ColoredName,
  CountryColorLegend,
} from "@/components/country-color-legend";

type MatchView = {
  id: string;
  home: string;
  away: string;
  homeColor?: string;
  awayColor?: string;
  status: string;
  homeScore: number;
  awayScore: number;
  minute: number;
  events: { minute: number; body: string }[];
};

export function HomeCup() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [matches, setMatches] = useState<MatchView[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let stop = false;
    async function checkSession() {
      const res = await fetch("/api/player/me");
      if (stop) return;
      const data = await res.json().catch(() => null);
      if (data?.player) {
        router.replace("/player");
        return;
      }
      setChecking(false);
    }
    checkSession();
    const t = setInterval(async () => {
      const res = await fetch("/api/player/me");
      const data = await res.json().catch(() => null);
      if (!stop && data?.player) router.replace("/player");
    }, 2500);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [router]);

  useEffect(() => {
    let stop = false;
    async function pull() {
      const res = await fetch("/api/matches");
      const data = await res.json();
      if (!stop && data.matches) setMatches(data.matches);
    }
    pull();
    const t = setInterval(pull, 4000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  async function loginWithCode() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/player/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Wrong code");
        setCode("");
        return;
      }
      setCode("");
      router.replace("/player");
    } finally {
      setBusy(false);
    }
  }

  const live = matches.filter((m) => m.status === "live");
  const other = matches.filter((m) => m.status !== "live");

  if (checking) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-5xl items-center justify-center px-4">
        <p className="text-sm text-white/50">Loading…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            Parlamentum Cup
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-4xl leading-tight text-white sm:text-5xl">
            World Cup
          </h1>
          <p className="max-w-2xl text-base text-white/70">
            Watch live terminal matches. Register your country, then enter the
            player code from an admin to open the desk.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-transparent text-white"
          >
            <Link href="/help">How does it work</Link>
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
            <Link href="/players">View players</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-transparent text-white"
          >
            <Link href="/credits">Credits</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-transparent text-white"
          >
            <Link href="/president">President desk</Link>
          </Button>
          <Button
            asChild
            className="bg-emerald-500 text-black hover:bg-emerald-400"
          >
            <Link href="/register">Register your country (presidents only)</Link>
          </Button>
        </div>
      </header>

      <section className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-4">
          <h2 className="font-[family-name:var(--font-fraunces)] text-2xl text-white">
            Live matches
          </h2>
          {live.length === 0 && (
            <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-6 text-white/60">
              No live matches right now. Check back when an admin kicks one off.
            </p>
          )}
          {live.map((m) => (
            <Link
              key={m.id}
              href={`/match/${m.id}`}
              className="block rounded-xl border border-emerald-400/25 bg-black/35 p-4 transition hover:border-emerald-300/50 hover:bg-black/45"
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-wider text-emerald-300">
                    Live · {m.minute}&apos; · open room
                  </p>
                  <h3 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
                    <ColoredName name={m.home} color={m.homeColor} />{" "}
                    {m.homeScore}–{m.awayScore}{" "}
                    <ColoredName name={m.away} color={m.awayColor} />
                  </h3>
                  <CountryColorLegend
                    className="mt-1 text-xs"
                    entries={[
                      { name: m.home, color: m.homeColor || "#10b981" },
                      { name: m.away, color: m.awayColor || "#0ea5e9" },
                    ]}
                  />
                </div>
              </div>
              <ul className="mt-4 max-h-56 space-y-2 overflow-y-auto text-sm text-white/80">
                {(m.events.length
                  ? m.events
                  : [{ minute: 0, body: "Waiting for kickoff commentary…" }]
                )
                  .slice(-12)
                  .map((e, i) => (
                    <li
                      key={`${m.id}-${i}`}
                      className="border-l border-white/15 pl-3"
                    >
                      {e.body}
                    </li>
                  ))}
              </ul>
            </Link>
          ))}

          {other.length > 0 && (
            <div className="space-y-2 pt-4">
              <h3 className="text-sm uppercase tracking-wider text-white/50">
                Board
              </h3>
              {other.map((m) => (
                <Link
                  key={m.id}
                  href={`/match/${m.id}`}
                  className="block text-sm text-white/65 hover:text-emerald-200"
                >
                  <span className="uppercase text-white/40">{m.status}</span>{" "}
                  <ColoredName name={m.home} color={m.homeColor} />{" "}
                  {m.homeScore}–{m.awayScore}{" "}
                  <ColoredName name={m.away} color={m.awayColor} />
                </Link>
              ))}
            </div>
          )}
        </div>

        <aside className="h-fit rounded-xl border border-white/10 bg-white/5 p-5">
          <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
            Player code
          </h2>
          <p className="mt-2 text-sm text-white/60">
            Enter the code your admin gave you. Codes are checked live on the
            server — nothing is saved in this browser until you sign in.
          </p>
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void loginWithCode();
            }}
          >
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Player code"
              type="password"
              autoComplete="off"
              name="cup-player-code"
              maxLength={32}
            />
            <Button
              type="submit"
              className="w-full bg-emerald-500 text-black hover:bg-emerald-400"
              disabled={busy || code.trim().length < 4}
            >
              {busy ? "Checking…" : "Enter player desk"}
            </Button>
            {msg && <p className="text-sm text-red-300">{msg}</p>}
          </form>
          <p className="mt-4 text-sm text-white/55">
            No code yet?{" "}
            <Link
              href="/register"
              className="text-emerald-300 underline-offset-4 hover:underline"
            >
              Register your country (presidents only)
            </Link>{" "}
            and message Supertallgamer on Parlamentum (Goiás, Brazil).
          </p>
        </aside>
      </section>
    </main>
  );
}
