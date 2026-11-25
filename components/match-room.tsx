"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MatchTerminal,
  type TerminalPublic,
} from "@/components/match-terminal";
import { MatchPitch } from "@/components/match-pitch";
import { MatchAdsRail } from "@/components/match-ads-rail";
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
  terminal: TerminalPublic | null;
};

type ChatMsg = {
  id: string;
  body: string;
  sender_kind: string;
  display_name: string;
  country: string | null;
  color?: string | null;
};

export function MatchRoom({ matchId }: { matchId: string }) {
  const [match, setMatch] = useState<MatchView | null>(null);
  const [error, setError] = useState("");
  const [choiceBusy, setChoiceBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [canChat, setCanChat] = useState(false);
  const [chatHint, setChatHint] = useState("Sign in as a player or president to chat.");
  const chatEnd = useRef<HTMLDivElement>(null);

  const pullMatch = useCallback(
    async (advance: boolean) => {
      const res = await fetch(`/api/matches/${matchId}`, {
        method: advance ? "POST" : "GET",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Match not found");
        setMatch(null);
        return;
      }
      setError("");
      setMatch(data.match);
    },
    [matchId],
  );

  const pullChat = useCallback(async () => {
    const res = await fetch(`/api/matches/${matchId}/chat`);
    const data = await res.json().catch(() => null);
    if (res.ok) setMessages(data.messages || []);
  }, [matchId]);

  useEffect(() => {
    let stop = false;
    async function auth() {
      const [p, pr] = await Promise.all([
        fetch("/api/player/me").then((r) => r.json().catch(() => null)),
        fetch("/api/president/me").then((r) => r.json().catch(() => null)),
      ]);
      if (stop) return;
      if (pr?.president) {
        setCanChat(true);
        setChatHint(`Chatting as president ${pr.president.username}`);
      } else if (p?.player) {
        setCanChat(true);
        setChatHint(`Chatting as ${p.player.username}`);
      } else {
        setCanChat(false);
        setChatHint("Sign in as a player or president to chat.");
      }
    }
    auth();
  }, []);

  useEffect(() => {
    let stop = false;
    async function loop() {
      if (stop) return;
      await pullMatch(match?.status === "live");
      await pullChat();
    }
    loop();
    const t = setInterval(loop, 1500);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [pullMatch, pullChat, match?.status]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function sendChoice(id: string, choice: string) {
    setChoiceBusy(true);
    try {
      await fetch(`/api/matches/${id}/choice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      });
      await pullMatch(true);
    } finally {
      setChoiceBusy(false);
    }
  }

  async function sendChat() {
    const text = draft.trim();
    if (!text || !canChat) return;
    setChatBusy(true);
    try {
      const res = await fetch(`/api/matches/${matchId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not send");
        return;
      }
      setDraft("");
      await pullChat();
    } finally {
      setChatBusy(false);
    }
  }

  const terminal = match?.terminal ?? null;
  const active = terminal?.pending
    ? { side: terminal.pending.side, position: terminal.pending.position }
    : null;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-emerald-300/80">
            Match room
          </p>
          <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-white">
            {match ? (
              <>
                <ColoredName name={match.home} color={match.homeColor} />{" "}
                {match.homeScore}–{match.awayScore}{" "}
                <ColoredName name={match.away} color={match.awayColor} />
              </>
            ) : (
              "Loading…"
            )}
          </h1>
          {match && (
            <CountryColorLegend
              className="mt-2"
              entries={[
                { name: match.home, color: match.homeColor || "#10b981" },
                { name: match.away, color: match.awayColor || "#0ea5e9" },
              ]}
            />
          )}
          <p className="mt-1 text-sm text-white/55">
            Names use each nation&apos;s color. Ads on the left while live,
            terminal + pitch in the middle, public chat on the right.
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          className="border-white/20 bg-transparent text-white"
        >
          <Link href="/">Back to board</Link>
        </Button>
      </header>

      {error && <p className="text-sm text-red-300">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[0.85fr_1.35fr_0.9fr]">
        {match ? (
          <MatchAdsRail
            matchId={match.id}
            matchLive={match.status === "live"}
          />
        ) : (
          <div className="text-sm text-white/40">Loading ads…</div>
        )}

        <div className="space-y-6">
          {terminal && match ? (
            <MatchTerminal
              matchId={match.id}
              home={match.home}
              away={match.away}
              terminal={terminal}
              onChoose={sendChoice}
              busy={choiceBusy || match.status !== "live"}
            />
          ) : match ? (
            <p className="rounded-xl border border-white/10 bg-black/30 p-4 text-sm text-white/60">
              {match.status} · {match.minute}&apos; — terminal opens at kickoff.
            </p>
          ) : (
            <p className="text-sm text-white/50">Loading match…</p>
          )}

          {terminal?.lineup && (
            <section className="space-y-3">
              <h2 className="font-[family-name:var(--font-fraunces)] text-xl text-white">
                Positions
              </h2>
              <MatchPitch
                homeName={match?.home || "Home"}
                awayName={match?.away || "Away"}
                home={terminal.lineup.home}
                away={terminal.lineup.away}
                active={active}
              />
            </section>
          )}
        </div>

        <aside className="flex min-h-[28rem] flex-col rounded-xl border border-white/10 bg-black/35">
          <div className="border-b border-white/10 px-4 py-3">
            <h2 className="font-[family-name:var(--font-fraunces)] text-lg text-white">
              Match chat
            </h2>
            <p className="text-xs text-white/45">{chatHint}</p>
          </div>
          <ul className="flex-1 space-y-2 overflow-y-auto px-4 py-3 text-sm">
            {messages.length === 0 && (
              <li className="text-white/40">No messages yet.</li>
            )}
            {messages.map((m) => (
              <li key={m.id} className="rounded-lg bg-white/5 px-3 py-2">
                <p className="text-[11px] uppercase tracking-wide text-white/45">
                  <ColoredName
                    name={m.display_name}
                    color={m.color}
                    className="font-semibold normal-case tracking-normal"
                  />
                  {m.sender_kind === "president" && (
                    <span className="ml-2 rounded border border-amber-300/40 px-1.5 py-0.5 text-[10px] text-amber-200">
                      President
                    </span>
                  )}
                  {m.country ? (
                    <>
                      {" · "}
                      <ColoredName
                        name={m.country}
                        color={m.color}
                        className="normal-case tracking-normal"
                      />
                    </>
                  ) : null}
                </p>
                <p className="mt-1 text-white/85">{m.body}</p>
              </li>
            ))}
            <div ref={chatEnd} />
          </ul>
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
              placeholder={canChat ? "Say something…" : "View only"}
              disabled={!canChat || chatBusy}
              maxLength={280}
              className="bg-black/30"
            />
            <Button
              type="submit"
              disabled={!canChat || chatBusy || draft.trim().length < 1}
              className="bg-emerald-500 text-black hover:bg-emerald-400"
            >
              Send
            </Button>
          </form>
        </aside>
      </div>
    </main>
  );
}
