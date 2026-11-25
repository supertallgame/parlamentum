"use client";

import { Button } from "@/components/ui/button";
import {
  ColoredName,
  CountryColorLegend,
} from "@/components/country-color-legend";

export type TerminalPublic = {
  minute: number;
  clockLabel: string;
  homeScore: number;
  awayScore: number;
  possession: "home" | "away";
  pending: null | {
    id: string;
    minute: number;
    kind: "build" | "shot" | "save";
    side: "home" | "away";
    position: string;
    role?: string;
    actor: string;
    actorLabel?: string;
    options: { key: string; label: string }[];
    secondsLeft: number;
    youDecide: boolean;
  };
  log: { minute: number; body: string }[];
  finished: boolean;
  lineup?: {
    home: {
      position: string;
      role: string;
      username: string;
      side: "home" | "away";
      label: string;
      color?: string;
    }[];
    away: {
      position: string;
      role: string;
      username: string;
      side: "home" | "away";
      label: string;
      color?: string;
    }[];
  };
  testPuppet?: boolean;
  homeColor?: string;
  awayColor?: string;
};

type Props = {
  matchId: string;
  home: string;
  away: string;
  terminal: TerminalPublic;
  onChoose: (matchId: string, choice: string) => void;
  busy?: boolean;
};

export function MatchTerminal({
  matchId,
  home,
  away,
  terminal,
  onChoose,
  busy,
}: Props) {
  const pending = terminal.pending;
  const actorText =
    pending?.actorLabel ||
    (pending
      ? `${pending.role || pending.position} ${pending.actor}`
      : "");
  const actorColor =
    pending?.side === "home"
      ? terminal.homeColor
      : pending?.side === "away"
        ? terminal.awayColor
        : undefined;
  const ballColor =
    terminal.possession === "home" ? terminal.homeColor : terminal.awayColor;
  const ballName = terminal.possession === "home" ? home : away;

  return (
    <article className="overflow-hidden rounded-xl border border-emerald-400/30 bg-[#06140f]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-500/20 bg-emerald-950/40 px-4 py-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-400/80">
            Match terminal
            {terminal.testPuppet ? " · secret test" : ""}
          </p>
          <h3 className="mt-0.5 font-[family-name:var(--font-fraunces)] text-lg text-white">
            <ColoredName name={home} color={terminal.homeColor} />{" "}
            <span className="font-mono text-emerald-300">
              {terminal.homeScore}–{terminal.awayScore}
            </span>{" "}
            <ColoredName name={away} color={terminal.awayColor} />
          </h3>
          <CountryColorLegend
            className="mt-2"
            entries={[
              { name: home, color: terminal.homeColor || "#10b981" },
              { name: away, color: terminal.awayColor || "#0ea5e9" },
            ]}
          />
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl tabular-nums text-emerald-300">
            {terminal.clockLabel}
          </p>
          <p className="text-[10px] uppercase tracking-wider text-emerald-500/70">
            {terminal.finished ? (
              "Full time"
            ) : (
              <>
                Ball ·{" "}
                <ColoredName
                  name={ballName}
                  color={ballColor}
                  className="normal-case tracking-normal"
                />
              </>
            )}
          </p>
        </div>
      </div>

      {pending && (
        <div
          className={`border-b px-4 py-3 ${
            pending.youDecide
              ? "border-amber-400/40 bg-amber-950/30"
              : "border-white/10 bg-black/20"
          }`}
        >
          <p className="text-xs uppercase tracking-wider text-white/50">
            {pending.kind === "save"
              ? "Keeper decision"
              : pending.kind === "shot"
                ? "Shot chance"
                : "On the ball"}{" "}
            · {pending.secondsLeft}s
          </p>
          <p className="mt-1 text-sm text-white">
            <ColoredName
              name={actorText}
              color={actorColor}
              className="font-medium"
            />
            {pending.youDecide ? " — your call" : " is deciding"}
          </p>
          {pending.youDecide && (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {pending.options.map((o) => (
                <Button
                  key={o.key}
                  disabled={busy}
                  onClick={() => onChoose(matchId, o.key)}
                  className="h-auto flex-col gap-0.5 bg-emerald-500 py-2 text-black hover:bg-emerald-400"
                >
                  <span className="font-mono text-lg font-bold">{o.key}</span>
                  <span className="text-[11px] font-normal leading-tight">
                    {o.label}
                  </span>
                </Button>
              ))}
            </div>
          )}
          {!pending.youDecide && (
            <div className="mt-2 flex flex-wrap gap-2 text-xs text-white/45">
              {pending.options.map((o) => (
                <span
                  key={o.key}
                  className="rounded border border-white/10 px-2 py-1 font-mono"
                >
                  {o.key}: {o.label}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <ul className="max-h-56 space-y-2 overflow-y-auto px-4 py-3 font-mono text-[12px] leading-relaxed text-emerald-100/80">
        {(terminal.log.length
          ? terminal.log
          : [{ minute: 0, body: "Waiting for kickoff…" }]
        )
          .slice(-16)
          .map((e, i) => (
            <li key={`${matchId}-log-${i}`} className="border-l border-emerald-500/25 pl-3">
              {e.body}
            </li>
          ))}
      </ul>
    </article>
  );
}
