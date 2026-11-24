"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MatchTerminal,
  type TerminalPublic,
} from "@/components/match-terminal";

type MatchView = {
  id: string;
  home: string;
  away: string;
  status: string;
  homeScore: number;
  awayScore: number;
  minute: number;
  events: { minute: number; body: string }[];
  terminal: TerminalPublic | null;
};

export function SecretWatch({ token }: { token: string }) {
  const [match, setMatch] = useState<MatchView | null>(null);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [playerName, setPlayerName] = useState<string | null>(null);
  const [choiceBusy, setChoiceBusy] = useState(false);

  const loadMe = useCallback(async () => {
    const res = await fetch("/api/player/me");
    const data = await res.json().catch(() => null);
    setPlayerName(data?.player?.username ?? null);
  }, []);

  const pull = useCallback(async () => {
    const tick = await fetch(`/api/matches/secret/${token}`, {
      method: "POST",
    });
    const res = tick.ok
      ? tick
      : await fetch(`/api/matches/secret/${token}`);
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setError(data?.error || "Match not found");
      setMatch(null);
      return;
    }
    setError("");
    setMatch(data.match);
  }, [token]);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  useEffect(() => {
    let stop = false;
    async function loop() {
      if (stop) return;
      await pull();
    }
    loop();
    const t = setInterval(loop, 1500);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [pull]);

  async function login() {
    setBusy(true);
    try {
      const res = await fetch("/api/player/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed");
        return;
      }
      setCode("");
      await loadMe();
      await pull();
    } finally {
      setBusy(false);
    }
  }

  async function sendChoice(matchId: string, choice: string) {
    setChoiceBusy(true);
    try {
      await fetch(`/api/matches/${matchId}/choice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      });
      await pull();
    } finally {
      setChoiceBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-10 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-amber-300/80">
            Secret test match
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-white">
            Mechanic check
          </h1>
          <p className="mt-1 text-sm text-white/55">
            Hidden from the public board. Bots auto-pick; you decide when your
            seat is tagged.
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          className="border-white/20 bg-transparent text-white"
        >
          <Link href="/">Home</Link>
        </Button>
      </header>

      {!playerName ? (
        <div className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-4">
          <p className="text-sm text-white/60">
            Enter the tester player code to take decisions in the terminal.
          </p>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void login();
            }}
          >
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Player code"
              type="password"
              className="max-w-xs bg-black/20"
              maxLength={32}
            />
            <Button
              type="submit"
              disabled={busy || code.trim().length < 4}
              className="bg-emerald-500 text-black hover:bg-emerald-400"
            >
              Sign in
            </Button>
          </form>
        </div>
      ) : (
        <p className="text-sm text-emerald-300/90">
          Signed in as {playerName}
        </p>
      )}

      {error && <p className="text-sm text-red-300">{error}</p>}

      {match?.terminal ? (
        <MatchTerminal
          matchId={match.id}
          home={match.home}
          away={match.away}
          terminal={match.terminal}
          onChoose={sendChoice}
          busy={choiceBusy}
        />
      ) : match ? (
        <p className="text-sm text-white/60">
          {match.home} {match.homeScore}–{match.awayScore} {match.away} ·{" "}
          {match.status} · {match.minute}&apos;
        </p>
      ) : (
        !error && <p className="text-sm text-white/50">Loading match…</p>
      )}

      {match && match.events?.length > 0 && (
        <ul className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-black/30 p-4 text-sm text-white/75">
          {match.events.slice(-20).map((e, i) => (
            <li key={`${e.minute}-${i}`} className="border-l border-white/15 pl-3">
              {e.body}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
