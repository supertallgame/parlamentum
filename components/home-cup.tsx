"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type MatchView = {
  id: string;
  home: string;
  away: string;
  status: string;
  homeScore: number;
  awayScore: number;
  minute: number;
  events: { minute: number; body: string }[];
};

const LS_USER = "pwc_username";

export function HomeCup() {
  const [username, setUsername] = useState("");
  const [savedUser, setSavedUser] = useState("");
  const [status, setStatus] = useState<{
    application: { status: string; inviteCode: string | null } | null;
    player: { country: string | null } | null;
  } | null>(null);
  const [matches, setMatches] = useState<MatchView[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const u = localStorage.getItem(LS_USER) || "";
    if (u) {
      setUsername(u);
      setSavedUser(u);
    }
  }, []);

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

  useEffect(() => {
    if (!savedUser) return;
    let stop = false;
    async function pull() {
      const res = await fetch(`/api/status?username=${encodeURIComponent(savedUser)}`);
      const data = await res.json();
      if (!stop) setStatus(data);
    }
    pull();
    const t = setInterval(pull, 5000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [savedUser]);

  async function applyAsPlayer() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Failed");
        return;
      }
      localStorage.setItem(LS_USER, data.username);
      setSavedUser(data.username);
      setMsg(
        data.status === "pending"
          ? "You're listed as a player. Waiting for admin approval."
          : data.message || "Saved",
      );
      const st = await fetch(`/api/status?username=${encodeURIComponent(data.username)}`);
      setStatus(await st.json());
    } finally {
      setBusy(false);
    }
  }

  const accepted = status?.application?.status === "accepted";
  const hasCountry = !!status?.player?.country;
  const live = matches.filter((m) => m.status === "live");
  const other = matches.filter((m) => m.status !== "live");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-8">
      <header className="space-y-3">
        <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
          Parlamentum Cup
        </p>
        <h1 className="font-[family-name:var(--font-fraunces)] text-4xl leading-tight text-white sm:text-5xl">
          Text World Cup
        </h1>
        <p className="max-w-2xl text-base text-white/70">
          Watch live text matches. Apply as a player, wait for an admin code, then
          claim your country on the team desk.
        </p>
      </header>

      {accepted && !hasCountry && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-amber-50">
          <p className="font-medium">Application accepted for {savedUser}</p>
          <p className="mt-1 text-sm text-amber-50/90">
            Go to <span className="font-mono">/team</span> in your browser bar,
            enter the code your admin gave you, and select your country.
          </p>
        </div>
      )}

      {hasCountry && (
        <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-emerald-50">
          Signed to <strong>{status?.player?.country}</strong> as {savedUser}.
        </div>
      )}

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
            <article
              key={m.id}
              className="rounded-xl border border-emerald-400/25 bg-black/35 p-4"
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-wider text-emerald-300">
                    Live · {m.minute}&apos;
                  </p>
                  <h3 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
                    {m.home} {m.homeScore}–{m.awayScore} {m.away}
                  </h3>
                </div>
              </div>
              <ul className="mt-4 max-h-56 space-y-2 overflow-y-auto text-sm text-white/80">
                {(m.events.length ? m.events : [{ minute: 0, body: "Waiting for kickoff commentary…" }])
                  .slice(-12)
                  .map((e, i) => (
                    <li key={`${m.id}-${i}`} className="border-l border-white/15 pl-3">
                      {e.body}
                    </li>
                  ))}
              </ul>
            </article>
          ))}

          {other.length > 0 && (
            <div className="space-y-2 pt-4">
              <h3 className="text-sm uppercase tracking-wider text-white/50">
                Board
              </h3>
              {other.map((m) => (
                <p key={m.id} className="text-sm text-white/65">
                  <span className="uppercase text-white/40">{m.status}</span>{" "}
                  {m.home} {m.homeScore}–{m.awayScore} {m.away}
                </p>
              ))}
            </div>
          )}
        </div>

        <aside className="h-fit rounded-xl border border-white/10 bg-white/5 p-5">
          <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
            I&apos;m a player
          </h2>
          <p className="mt-2 text-sm text-white/60">
            Enter your Parlamentum username. An admin must accept you and give
            you a code.
          </p>
          <div className="mt-4 space-y-3">
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              maxLength={32}
            />
            <Button
              className="w-full bg-emerald-500 text-black hover:bg-emerald-400"
              disabled={busy || username.trim().length < 2}
              onClick={applyAsPlayer}
            >
              {busy ? "Saving…" : "Save as player"}
            </Button>
            {msg && <p className="text-sm text-white/70">{msg}</p>}
            {status?.application?.status === "pending" && (
              <p className="text-sm text-amber-200/90">
                Status: pending admin approval
              </p>
            )}
          </div>
        </aside>
      </section>
    </main>
  );
}
