"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  MatchTerminal,
  type TerminalPublic,
} from "@/components/match-terminal";
import Link from "next/link";
import { PlayerStatsView } from "@/components/player-stats-view";
import { DEFAULT_STATS, type PlayerStats } from "@/lib/stats";

type Player = {
  id: string;
  username: string;
  country: string | null;
  color: string;
  stats?: PlayerStats;
};

type ChatMessage = {
  id: string;
  body: string;
  username: string;
  country: string | null;
  color: string;
  created_at?: string;
};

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

export function PlayerDesk() {
  const router = useRouter();
  const [player, setPlayer] = useState<Player | null>(null);
  const [alsoPresident, setAlsoPresident] = useState(false);
  const [revision, setRevision] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [matches, setMatches] = useState<MatchView[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [choiceBusy, setChoiceBusy] = useState(false);
  const [switchBusy, setSwitchBusy] = useState(false);
  const chatEnd = useRef<HTMLDivElement>(null);

  const kickOut = useCallback(async () => {
    await fetch("/api/player/logout", { method: "POST" }).catch(() => {});
    router.replace("/");
  }, [router]);

  useEffect(() => {
    let stop = false;
    async function pullMe() {
      const res = await fetch("/api/player/me");
      if (stop) return;
      const data = await res.json().catch(() => null);
      if (!data?.player) {
        await kickOut();
        return;
      }
      setPlayer(data.player);
      setAlsoPresident(!!data.alsoPresident);
      setRevision(data.revision || "");
    }
    pullMe();
    const t = setInterval(pullMe, 2000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [kickOut]);

  async function switchToPresident() {
    setSwitchBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/role/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: "president" }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setMsg(data?.error || "Could not open president desk");
        return;
      }
      router.push("/president");
    } finally {
      setSwitchBusy(false);
    }
  }

  useEffect(() => {
    if (!player) return;
    let stop = false;
    async function pullChat() {
      const res = await fetch("/api/chat");
      if (stop) return;
      if (res.status === 401) {
        await kickOut();
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setMessages(data.messages || []);
    }
    pullChat();
    const t = setInterval(pullChat, 2000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [player, kickOut]);

  useEffect(() => {
    let stop = false;
    async function pullMatches() {
      // Authenticated tick advances the clock; anonymous GET is read-only
      const res = await fetch("/api/matches/tick", { method: "POST" });
      if (res.status === 401) {
        const fallback = await fetch("/api/matches");
        const data = await fallback.json();
        if (!stop && data.matches) setMatches(data.matches);
        return;
      }
      const data = await res.json();
      if (!stop && data.matches) setMatches(data.matches);
    }
    pullMatches();
    const t = setInterval(pullMatches, 1000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  async function sendChoice(matchId: string, choice: string) {
    setChoiceBusy(true);
    setMsg("");
    try {
      const res = await fetch(`/api/matches/${matchId}/choice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || "Choice failed");
        return;
      }
      const refresh = await fetch("/api/matches/tick", { method: "POST" });
      const next = await refresh.json();
      if (next.matches) setMatches(next.matches);
    } finally {
      setChoiceBusy(false);
    }
  }

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function sendChat() {
    const body = draft.trim();
    if (!body) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await res.json();
      if (res.status === 401) {
        await kickOut();
        return;
      }
      if (!res.ok) {
        setMsg(data.error || "Could not send");
        return;
      }
      setDraft("");
      const chat = await fetch("/api/chat");
      if (chat.ok) {
        const next = await chat.json();
        setMessages(next.messages || []);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!player) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-5xl items-center justify-center px-4">
        <p className="text-sm text-white/50">Opening player desk…</p>
      </main>
    );
  }

  const live = matches.filter((m) => m.status === "live");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-10 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            Player desk
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-white sm:text-4xl">
            Welcome, {player.username}
          </h1>
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium text-black"
              style={{ backgroundColor: player.color }}
            >
              <span
                className="size-2 rounded-full bg-black/40"
                aria-hidden
              />
              {player.country || "Unassigned"}
            </span>
            <span className="text-xs text-white/40">Live · {revision.slice(-8)}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {alsoPresident && (
            <Button
              className="bg-violet-500 text-black hover:bg-violet-400"
              disabled={switchBusy}
              onClick={() => void switchToPresident()}
            >
              {switchBusy ? "Switching…" : "Switch to president"}
            </Button>
          )}
          <Button
            variant="outline"
            className="border-white/20 bg-transparent text-white"
            onClick={() => void kickOut()}
          >
            Sign out
          </Button>
        </div>
      </header>

      {msg && (
        <p className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-red-300">
          {msg}
        </p>
      )}

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
          Your stats
        </h2>
        <p className="text-sm text-white/55">
          Admins set these. Higher attributes improve your terminal success % —
          a stronger opposing XI can still pull it down. There is no pay-to-win
          shop — only admins can raise stats. Browse the roster on the{" "}
          <Link href="/players" className="text-emerald-300 underline-offset-4 hover:underline">
            players page
          </Link>
          .
        </p>
        <PlayerStatsView stats={player.stats || DEFAULT_STATS} />
      </section>

      <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-4">
          <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
            Live matches
          </h2>
          {live.length === 0 && (
            <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-5 text-sm text-white/60">
              No live matches yet. Stay tuned.
            </p>
          )}
          {live.map((m) =>
            m.terminal ? (
              <div key={m.id} className="space-y-2">
                <Link
                  href={`/match/${m.id}`}
                  className="text-xs text-emerald-300/90 underline-offset-2 hover:underline"
                >
                  Open big match room →
                </Link>
                <MatchTerminal
                  matchId={m.id}
                  home={m.home}
                  away={m.away}
                  terminal={m.terminal}
                  onChoose={sendChoice}
                  busy={choiceBusy}
                />
              </div>
            ) : (
              <article
                key={m.id}
                className="rounded-xl border border-emerald-400/25 bg-black/35 p-4"
              >
                <p className="text-xs uppercase tracking-wider text-emerald-300">
                  Live · {m.minute}&apos;
                </p>
                <h3 className="mt-1 font-[family-name:var(--font-fraunces)] text-lg text-white">
                  {m.home} {m.homeScore}–{m.awayScore} {m.away}
                </h3>
                <Link
                  href={`/match/${m.id}`}
                  className="mt-2 inline-block text-xs text-emerald-300/90 underline-offset-2 hover:underline"
                >
                  Open match room →
                </Link>
                <ul className="mt-3 max-h-40 space-y-2 overflow-y-auto text-sm text-white/75">
                  {(m.events.length
                    ? m.events
                    : [{ minute: 0, body: "Kickoff soon…" }]
                  )
                    .slice(-8)
                    .map((e, i) => (
                      <li
                        key={`${m.id}-${i}`}
                        className="border-l border-white/15 pl-3"
                      >
                        {e.body}
                      </li>
                    ))}
                </ul>
              </article>
            ),
          )}

          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <h2 className="font-[family-name:var(--font-fraunces)] text-lg text-white">
              Your nation
            </h2>
            <p className="mt-2 text-sm text-white/65">
              You play for{" "}
              <strong style={{ color: player.color }}>
                {player.country || "—"}
              </strong>
              . Admins can update your account live — changes show up here
              within seconds.
            </p>
          </div>
        </div>

        <div className="flex min-h-[28rem] flex-col rounded-xl border border-white/10 bg-black/30">
          <div className="border-b border-white/10 px-4 py-3">
            <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
              Cup chat
            </h2>
            <p className="text-xs text-white/45">Live with every signed-in player</p>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 && (
              <p className="text-sm text-white/45">No messages yet. Say hello.</p>
            )}
            {messages.map((m) => (
              <div key={m.id} className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className="rounded-full px-2 py-0.5 font-medium text-black"
                    style={{ backgroundColor: m.color }}
                  >
                    {m.country || "—"}
                  </span>
                  <span className="font-medium" style={{ color: m.color }}>
                    {m.username}
                  </span>
                </div>
                <p className="text-sm text-white/90">{m.body}</p>
              </div>
            ))}
            <div ref={chatEnd} />
          </div>
          <form
            className="flex gap-2 border-t border-white/10 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void sendChat();
            }}
          >
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Message the cup…"
              maxLength={280}
              className="bg-black/20"
            />
            <Button
              type="submit"
              className="bg-emerald-500 text-black hover:bg-emerald-400"
              disabled={busy || draft.trim().length < 1}
            >
              Send
            </Button>
          </form>
          {msg && <p className="px-3 pb-3 text-sm text-red-300">{msg}</p>}
        </div>
      </section>
    </main>
  );
}
