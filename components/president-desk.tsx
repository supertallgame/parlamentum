"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import {
  MatchTerminal,
  type TerminalPublic,
} from "@/components/match-terminal";
import { BENCH_MAX } from "@/lib/constants";
import { FIELD_POSITIONS } from "@/lib/positions";

type President = { id: string; username: string; country: string };
type Member = {
  id: string;
  display_name: string;
  slot_kind: "position" | "bench";
  position: string | null;
};
type MatchView = {
  id: string;
  home: string;
  away: string;
  status: string;
  homeScore: number;
  awayScore: number;
  minute: number;
  terminal: TerminalPublic | null;
};

const STORAGE_KEY = "pwc_president_remembered";

export function PresidentDesk() {
  const [checking, setChecking] = useState(true);
  const [president, setPresident] = useState<President | null>(null);
  const [roster, setRoster] = useState<Member[]>([]);
  const [matchLocked, setMatchLocked] = useState(false);
  const [matches, setMatches] = useState<MatchView[]>([]);
  const [code, setCode] = useState("");
  const [newName, setNewName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const loadMe = useCallback(async () => {
    const res = await fetch("/api/president/me");
    const data = await res.json();
    if (data.president) {
      setPresident(data.president);
      setRoster(data.roster || []);
      setMatchLocked(!!data.matchLocked);
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ country: data.president.country }),
        );
      } catch {
        /* ignore */
      }
    } else {
      setPresident(null);
      setRoster([]);
      setMatchLocked(false);
    }
    setChecking(false);
  }, []);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  useEffect(() => {
    if (!president) return;
    let stop = false;
    async function pull() {
      const tick = await fetch("/api/matches/tick", { method: "POST" });
      const res = tick.ok ? tick : await fetch("/api/matches");
      const data = await res.json();
      if (!stop && data.matches) {
        setMatches(data.matches);
      }
      const me = await fetch("/api/president/me");
      const mine = await me.json();
      if (!stop && mine.president) {
        setRoster(mine.roster || []);
        setMatchLocked(!!mine.matchLocked);
      }
    }
    pull();
    const t = setInterval(pull, 1500);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [president]);

  async function login() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/president/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Login failed");
        return;
      }
      setCode("");
      await loadMe();
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/president/logout", { method: "POST" });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setPresident(null);
    setRoster([]);
  }

  async function rosterAction(body: Record<string, unknown>) {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/president/roster", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Update failed");
        return;
      }
      setRoster(data.roster || []);
      setNewName("");
    } finally {
      setBusy(false);
    }
  }

  if (checking) {
    return (
      <main className="mx-auto flex min-h-screen items-center justify-center px-4">
        <p className="text-sm text-white/50">Opening president desk…</p>
      </main>
    );
  }

  if (!president) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            Presidents only
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-white">
            President desk
          </h1>
          <p className="text-sm text-white/60">
            Enter the president code an admin gave you. Stay signed in on this
            device — you won&apos;t need to type it again until you sign out.
          </p>
        </div>
        <form
          className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void login();
          }}
        >
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="President code"
            type="password"
            autoComplete="off"
            className="bg-black/20"
          />
          <Button
            type="submit"
            className="w-full bg-emerald-500 text-black hover:bg-emerald-400"
            disabled={busy || code.trim().length < 4}
          >
            {busy ? "Signing in…" : "Enter desk"}
          </Button>
          {msg && <p className="text-sm text-red-300">{msg}</p>}
        </form>
        <Link href="/" className="text-sm text-emerald-300 hover:underline">
          Back to home
        </Link>
      </main>
    );
  }

  const live = matches.filter(
    (m) =>
      m.status === "live" &&
      (m.home === president.country || m.away === president.country),
  );
  const field = roster.filter((m) => m.slot_kind === "position");
  const bench = roster.filter((m) => m.slot_kind === "bench");
  const taken = new Set(field.map((m) => m.position).filter(Boolean));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            President desk
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-white">
            {president.country}
          </h1>
          <p className="text-sm text-white/60">
            Signed in as {president.username}
            {matchLocked ? " · roster locked (match live)" : ""}
          </p>
        </div>
        <Button
          variant="outline"
          className="border-white/20 bg-transparent text-white"
          onClick={() => void logout()}
        >
          Sign out
        </Button>
      </header>

      {msg && (
        <p className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-red-300">
          {msg}
        </p>
      )}

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Live matches
        </h2>
        {live.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-black/30 px-4 py-5 text-sm text-white/55">
            No live match for {president.country} right now.
          </p>
        ) : (
          live.map((m) =>
            m.terminal ? (
              <MatchTerminal
                key={m.id}
                matchId={m.id}
                home={m.home}
                away={m.away}
                terminal={m.terminal}
                onChoose={() => {}}
                busy
              />
            ) : (
              <p key={m.id} className="text-sm text-white/70">
                {m.home} {m.homeScore}–{m.awayScore} {m.away} · {m.minute}&apos;
              </p>
            ),
          )
        )}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
            Starting XI
          </h2>
          <ul className="space-y-2">
            {FIELD_POSITIONS.map((pos) => {
              const holder = field.find((m) => m.position === pos);
              return (
                <li
                  key={pos}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2"
                >
                  <span className="font-mono text-xs text-emerald-300">{pos}</span>
                  <span className="flex-1 text-sm text-white">
                    {holder?.display_name || "— empty —"}
                  </span>
                  {holder && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-white/20 bg-transparent text-white"
                      disabled={busy || matchLocked}
                      onClick={() =>
                        void rosterAction({
                          action: "assign",
                          memberId: holder.id,
                          position: null,
                        })
                      }
                    >
                      To bench
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
            Bench ({bench.length}/{BENCH_MAX})
          </h2>
          {bench.length === 0 && (
            <p className="text-sm text-white/50">No one on the bench.</p>
          )}
          <ul className="space-y-2">
            {bench.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2"
              >
                <span className="flex-1 text-sm text-white">{m.display_name}</span>
                <SelectField
                  className="h-8 w-auto text-xs"
                  disabled={busy || matchLocked}
                  defaultValue=""
                  onChange={(e) => {
                    const v = e.target.value;
                    if (!v) return;
                    void rosterAction({
                      action: "assign",
                      memberId: m.id,
                      position: v,
                    });
                    e.target.value = "";
                  }}
                >
                  <option value="">Place…</option>
                  {FIELD_POSITIONS.filter((p) => !taken.has(p)).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </SelectField>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/20 bg-transparent text-white"
                  disabled={busy || matchLocked}
                  onClick={() =>
                    void rosterAction({ action: "remove", memberId: m.id })
                  }
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>

          <form
            className="flex gap-2 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              void rosterAction({ action: "add", displayName: newName });
            }}
          >
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Add player name"
              maxLength={32}
              disabled={busy || matchLocked || bench.length >= BENCH_MAX}
              className="bg-black/20"
            />
            <Button
              type="submit"
              className="bg-emerald-500 text-black hover:bg-emerald-400"
              disabled={
                busy ||
                matchLocked ||
                newName.trim().length < 2 ||
                bench.length >= BENCH_MAX
              }
            >
              Add
            </Button>
          </form>
          {matchLocked && (
            <p className="text-xs text-amber-300/90">
              Match live — you can watch, but you can&apos;t move bench players
              into positions until full time.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
