"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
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
  const [claiming, setClaiming] = useState(true);
  const [startBusy, setStartBusy] = useState(false);
  const [playerName, setPlayerName] = useState<string | null>(null);
  const [choiceBusy, setChoiceBusy] = useState(false);
  const leavingRef = useRef(false);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const leave = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    try {
      void fetch(`/api/matches/secret/${token}/leave`, {
        method: "POST",
        keepalive: true,
      });
    } catch {
      // ignore — page is closing
    }
  }, [token]);

  const pull = useCallback(
    async (opts?: { advance?: boolean }) => {
      const advance = opts?.advance ?? false;
      const res = advance
        ? await fetch(`/api/matches/secret/${token}`, { method: "POST" })
        : await fetch(`/api/matches/secret/${token}`);
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Match not found");
        setMatch(null);
        return;
      }
      setError("");
      setMatch(data.match);
    },
    [token],
  );

  // Auto-sign-in as the tester when the invite opens.
  useEffect(() => {
    let cancelled = false;
    // Cancel a pending leave from React Strict Mode remount / quick back-nav.
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    leavingRef.current = false;

    async function claim() {
      setClaiming(true);
      setError("");
      try {
        const res = await fetch(`/api/matches/secret/${token}/claim`, {
          method: "POST",
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          if (!cancelled) {
            setError(data?.error || "Could not join as tester");
            setClaiming(false);
          }
          return;
        }
        if (cancelled) return;
        setPlayerName(data.player?.username ?? null);
        if (data.match) setMatch(data.match);
        else await pull({ advance: false });
      } finally {
        if (!cancelled) setClaiming(false);
      }
    }
    void claim();
    return () => {
      cancelled = true;
    };
  }, [token, pull]);

  // Sign out when leaving the page (navigate away, close tab, refresh).
  useEffect(() => {
    const onLeave = () => leave();
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("beforeunload", onLeave);
      // Debounce so Strict Mode remount does not wipe the session.
      if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = setTimeout(() => leave(), 500);
    };
  }, [leave]);

  // Tick only while live.
  useEffect(() => {
    if (match?.status !== "live") return;
    let stop = false;
    async function loop() {
      if (stop) return;
      await pull({ advance: true });
    }
    loop();
    const t = setInterval(loop, 1500);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [pull, match?.status]);

  async function startMatch() {
    setStartBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/matches/secret/${token}/start`, {
        method: "POST",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not start match");
        return;
      }
      if (data.match) setMatch(data.match);
      else await pull({ advance: false });
    } finally {
      setStartBusy(false);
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
      await pull({ advance: true });
    } finally {
      setChoiceBusy(false);
    }
  }

  const waiting = match?.status === "scheduled";
  const live = match?.status === "live";
  const finished = match?.status === "finished";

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
            Opening this link signs you in as the tester. Clock stays at 0&apos;
            until you press Start. You control every seat as tester1… with
            Home/Away tags (secret test only). Leaving signs you out.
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

      {claiming && (
        <p className="text-sm text-white/50">Signing you in as tester…</p>
      )}

      {!claiming && playerName && (
        <p className="text-sm text-emerald-300/90">
          Signed in as {playerName}
        </p>
      )}

      {waiting && playerName && (
        <div className="space-y-3 rounded-xl border border-amber-400/30 bg-amber-950/20 p-5">
          <p className="text-sm text-amber-100/90">
            Match is ready and{" "}
            <span className="font-medium text-amber-200">not started</span>.
            The clock will not run until you kick off.
          </p>
          <Button
            disabled={startBusy}
            onClick={() => void startMatch()}
            className="bg-emerald-500 px-6 text-black hover:bg-emerald-400"
          >
            {startBusy ? "Starting…" : "Start match"}
          </Button>
        </div>
      )}

      {error && <p className="text-sm text-red-300">{error}</p>}

      {live && match?.terminal ? (
        <MatchTerminal
          matchId={match.id}
          home={match.home}
          away={match.away}
          terminal={match.terminal}
          onChoose={sendChoice}
          busy={choiceBusy}
        />
      ) : finished && match?.terminal ? (
        <MatchTerminal
          matchId={match.id}
          home={match.home}
          away={match.away}
          terminal={match.terminal}
          onChoose={sendChoice}
          busy
        />
      ) : match && !waiting && !claiming ? (
        <p className="text-sm text-white/60">
          {match.home} {match.homeScore}–{match.awayScore} {match.away} ·{" "}
          {match.status} · {match.minute}&apos;
        </p>
      ) : null}
    </main>
  );
}
