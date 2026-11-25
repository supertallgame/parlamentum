/** Event-driven terminal football — idle clock 2s = 1'; choices pause the clock. */

import {
  FIELD_POSITIONS,
  positionRole,
  seatDisplayName,
  type FieldPosition,
} from "@/lib/positions";
import {
  actorStatForAction,
  DEFAULT_STATS,
  effectiveSuccessRate,
  type ActionKind,
  type PlayerStats,
} from "@/lib/stats";

export const REAL_MS_PER_GAME_MINUTE = 2000;
export const MATCH_GAME_MINUTES = 90;
/** Real seconds a human has to pick; clock is frozen while they decide. */
export const CHOICE_WINDOW_MS = 10_000;
/** Keeper timeout always stays middle. */
export const KEEPER_TIMEOUT_CHOICE: ChoiceKey = "B";

export const POSITIONS = FIELD_POSITIONS;
export type Position = FieldPosition;
export type Side = "home" | "away";
export type ChoiceKey = "A" | "B" | "C" | "D";
export type ShotLane = "L" | "M" | "R";

export type Seat = {
  kind: "human" | "bot";
  playerId: string | null;
  username: string;
  stats: PlayerStats;
};

export type Option = {
  key: ChoiceKey;
  label: string;
  /** Base pass / dribble success rate 0–1 before stats. Shots ignore this. */
  successRate?: number;
  action?: ActionKind;
  /** Shot lane if this option is a shot. */
  shotLane?: ShotLane;
  /** Abort chance / safe recycle. */
  abort?: boolean;
};

export type PendingEvent = {
  id: string;
  minute: number;
  kind: "build" | "shot" | "save";
  side: Side;
  position: Position;
  options: Option[];
  deadlineMs: number;
  shotLane?: ShotLane;
  shooterName?: string;
};

export type TerminalState = {
  version: 1;
  startedAtMs: number;
  possession: Side;
  lineup: { home: Record<Position, Seat>; away: Record<Position, Seat> };
  /** Average overall of each XI — stronger side presses opponent success %. */
  teamPower: { home: number; away: number };
  pending: PendingEvent | null;
  /** Game minutes at which a new event should spawn (ascending). */
  schedule: number[];
  scheduleIndex: number;
  log: { minute: number; body: string }[];
  /** Accumulated wall time while a human was deciding (clock frozen). */
  clockPauseMs: number;
  /** Wall time when the current human decision pause began. */
  pauseStartedAtMs: number | null;
  /**
   * SECRET TEST ONLY — one player drives every seat. Never set for real cups.
   * When set, that playerId may choose for any pending seat.
   */
  testPuppetPlayerId?: string | null;
  /**
   * PRIVATE 1v1 ONLY — admin controls all Home seats; player controls all Away.
   * Never set for public cup matches.
   */
  privateHomeAdminId?: string | null;
  privateAwayPlayerId?: string | null;
  /** When set, that admin decides for BOTH sides (solo self-test in one tab). */
  privateSoloAdminId?: string | null;
};

export type PublicLineupSeat = {
  position: Position;
  role: string;
  username: string;
  side: Side;
  label: string;
  /** Nation color for this seat's side. */
  color?: string;
};

export type PublicTerminal = {
  minute: number;
  clockLabel: string;
  homeScore: number;
  awayScore: number;
  possession: Side;
  pending: null | {
    id: string;
    minute: number;
    kind: PendingEvent["kind"];
    side: Side;
    position: Position;
    role: string;
    actor: string;
    /** e.g. "CM tester3 · Home" */
    actorLabel: string;
    options: { key: ChoiceKey; label: string }[];
    secondsLeft: number;
    youDecide: boolean;
  };
  log: { minute: number; body: string }[];
  finished: boolean;
  lineup: { home: PublicLineupSeat[]; away: PublicLineupSeat[] };
  /** True only for secret mechanic-check fixtures. */
  testPuppet: boolean;
  /** Nation colors for home / away (set by match public layer). */
  homeColor?: string;
  awayColor?: string;
};

function sideTag(side: Side): string {
  return side === "home" ? "Home" : "Away";
}

function actorLabel(side: Side, pos: Position, username: string): string {
  return `${seatDisplayName(pos, username)} · ${sideTag(side)}`;
}

function publicLineupFromState(
  state: TerminalState,
): PublicTerminal["lineup"] {
  const mapSide = (side: Side): PublicLineupSeat[] =>
    POSITIONS.map((position) => {
      const seat = state.lineup[side][position];
      return {
        position,
        role: positionRole(position),
        username: seat.username,
        side,
        label: actorLabel(side, position, seat.username),
      };
    });
  return { home: mapSide("home"), away: mapSide("away") };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)]!;
}

function clampMinute(m: number) {
  return Math.max(0, Math.min(MATCH_GAME_MINUTES, m));
}

/** Normalize older persisted states that predate clock-pause fields. */
export function normalizeTerminalState(state: TerminalState): TerminalState {
  return {
    ...state,
    clockPauseMs: state.clockPauseMs ?? 0,
    pauseStartedAtMs: state.pauseStartedAtMs ?? null,
    testPuppetPlayerId: state.testPuppetPlayerId ?? null,
    privateHomeAdminId: state.privateHomeAdminId ?? null,
    privateAwayPlayerId: state.privateAwayPlayerId ?? null,
    privateSoloAdminId: state.privateSoloAdminId ?? null,
  };
}

function openPauseMs(state: TerminalState, nowMs: number): number {
  const base = state.clockPauseMs ?? 0;
  if (state.pauseStartedAtMs == null) return base;
  return base + Math.max(0, nowMs - state.pauseStartedAtMs);
}

export function gameMinuteNow(
  startedAtMs: number,
  nowMs = Date.now(),
  clockPauseMs = 0,
): number {
  return clampMinute(
    Math.floor((nowMs - startedAtMs - clockPauseMs) / REAL_MS_PER_GAME_MINUTE),
  );
}

function minuteOf(state: TerminalState, nowMs: number): number {
  // While a decision is open, pin the clock to that event's minute.
  if (state.pending) return state.pending.minute;
  return gameMinuteNow(state.startedAtMs, nowMs, openPauseMs(state, nowMs));
}

/** Freeze the match clock while a human must choose. */
function ensurePausedForHuman(
  state: TerminalState,
  nowMs: number,
): TerminalState {
  if (!state.pending) return state;
  const seat = actorSeat(state, state.pending.side, state.pending.position);
  if (seat.kind !== "human") return state;
  if (state.pauseStartedAtMs != null) return state;
  return { ...state, pauseStartedAtMs: nowMs };
}

/** Unfreeze once no decision is left (both actors done, or single actor done). */
function resumeClockIfIdle(state: TerminalState, nowMs: number): TerminalState {
  if (state.pending) return state;
  if (state.pauseStartedAtMs == null) {
    return { ...state, pauseStartedAtMs: null };
  }
  const added = Math.max(0, nowMs - state.pauseStartedAtMs);
  return {
    ...state,
    clockPauseMs: (state.clockPauseMs ?? 0) + added,
    pauseStartedAtMs: null,
  };
}

export function clockLabel(minute: number): string {
  if (minute >= 90) return "90:00";
  const m = Math.floor(minute);
  return `${String(m).padStart(2, "0")}:00`;
}

/** ~10 events / match → a few shot chances → typical 0–3 goals per side. */
export function buildSchedule(matchId: string): number[] {
  const rng = mulberry32(hashSeed(matchId + ":sched"));
  const out: number[] = [];
  let t = 4 + Math.floor(rng() * 4); // first event 4–7'
  while (t < 88) {
    out.push(t);
    t += 7 + Math.floor(rng() * 5); // every 7–11'
  }
  if (out[out.length - 1]! < 85) out.push(86 + Math.floor(rng() * 3));
  return out;
}

const OUTFIELD: Position[] = POSITIONS.filter((p) => p !== "GK");
const ATTACKERS: Position[] = ["LW", "ST", "RW", "CM1", "CM2", "CM3"];
const MIDFIELD: Position[] = ["CM1", "CM2", "CM3", "LW", "RW"];

function botName(side: Side, pos: Position) {
  return `${side === "home" ? "H" : "A"}-${pos}`;
}

function seatStats(
  lookup: StatsLookup | undefined,
  playerId: string | null,
  username: string,
): PlayerStats {
  if (playerId && lookup?.byPlayerId[playerId]) {
    return lookup.byPlayerId[playerId]!;
  }
  const byName = lookup?.byUsername[username.toLowerCase()];
  return byName ?? DEFAULT_STATS;
}

function teamPowerFromLineup(
  lineup: TerminalState["lineup"],
): { home: number; away: number } {
  const avg = (side: Side) => {
    let sum = 0;
    for (const pos of POSITIONS) {
      sum += lineup[side][pos]?.stats?.overall ?? DEFAULT_STATS.overall;
    }
    return Math.round(sum / POSITIONS.length);
  };
  return { home: avg("home"), away: avg("away") };
}

export type StatsLookup = {
  byPlayerId: Record<string, PlayerStats>;
  byUsername: Record<string, PlayerStats>;
};

export function defaultLineup(
  homeName: string,
  awayName: string,
  humans: {
    playerId: string;
    username: string;
    country: string;
    side: Side;
    stats?: PlayerStats;
  }[] = [],
  lookup?: StatsLookup,
): TerminalState["lineup"] {
  const mk = (side: Side, country: string) => {
    const seats = {} as Record<Position, Seat>;
    for (const pos of POSITIONS) {
      const username = `${country.slice(0, 12)} ${pos}`;
      seats[pos] = {
        kind: "bot",
        playerId: null,
        username,
        stats: seatStats(lookup, null, username),
      };
    }
    const pool = humans.filter((h) => h.side === side);
    const order: Position[] = ["ST", "CM2", "GK", "LW", "RW", "CB1", "CM1", "CM3", "LB", "RB", "CB2"];
    let i = 0;
    for (const h of pool) {
      const pos = order[i++] ?? pick(() => Math.random(), POSITIONS);
      seats[pos] = {
        kind: "human",
        playerId: h.playerId,
        username: h.username,
        stats: h.stats ?? seatStats(lookup, h.playerId, h.username),
      };
    }
    return seats;
  };
  return { home: mk("home", homeName), away: mk("away", awayName) };
}

function buildOptions(): Option[] {
  return [
    { key: "A", label: "Short pass", successRate: 0.64, action: "short_pass" },
    { key: "B", label: "Long ball", successRate: 0.4, action: "long_ball" },
    { key: "C", label: "Dribble", successRate: 0.48, action: "dribble" },
    {
      key: "D",
      label: "Safe recycle",
      successRate: 0.74,
      action: "recycle",
      abort: true,
    },
  ];
}

function shotOptions(): Option[] {
  return [
    { key: "A", label: "Shoot LEFT", shotLane: "L" },
    { key: "B", label: "Shoot MIDDLE", shotLane: "M" },
    { key: "C", label: "Shoot RIGHT", shotLane: "R" },
    {
      key: "D",
      label: "Pass it off",
      abort: true,
      successRate: 0.72,
      action: "lay_off",
    },
  ];
}

function saveOptions(): Option[] {
  return [
    { key: "A", label: "Dive LEFT", shotLane: "L" },
    { key: "B", label: "Stay MIDDLE", shotLane: "M" },
    { key: "C", label: "Dive RIGHT", shotLane: "R" },
    { key: "D", label: "Guess LEFT", shotLane: "L" }, // D duplicates a lane so keeper isn't forced middle
  ];
}

function laneLabel(lane: ShotLane) {
  return lane === "L" ? "LEFT" : lane === "M" ? "MIDDLE" : "RIGHT";
}

/**
 * SECRET TEST ONLY. Puts tester1…tester11 on each side, all driven by one
 * playerId. Real cup kickoffs must never pass testControlAll.
 */
export function applySecretTestPuppet(
  lineup: TerminalState["lineup"],
  playerId: string,
  stats: PlayerStats,
): TerminalState["lineup"] {
  const next = {
    home: { ...lineup.home },
    away: { ...lineup.away },
  };
  for (const side of ["home", "away"] as Side[]) {
    let n = 1;
    for (const pos of POSITIONS) {
      next[side][pos] = {
        kind: "human",
        playerId,
        username: `tester${n}`,
        stats: { ...stats },
      };
      n += 1;
    }
  }
  return next;
}

/**
 * PRIVATE 1v1 ONLY. Admin drives Home tester1…11; challenger drives Away.
 * All seats snapshotted at the given stats (usually 70 flat).
 * Pass awayPlayerId=null for solo admin self-test (both sides).
 */
export function applyPrivateDualControl(
  lineup: TerminalState["lineup"],
  awayPlayerId: string | null,
  stats: PlayerStats,
): TerminalState["lineup"] {
  const next = {
    home: { ...lineup.home },
    away: { ...lineup.away },
  };
  let n = 1;
  for (const pos of POSITIONS) {
    next.home[pos] = {
      kind: "human",
      // Home is driven by privateHomeAdminId, not a player id.
      playerId: null,
      username: `tester${n}`,
      stats: { ...stats },
    };
    next.away[pos] = {
      kind: "human",
      playerId: awayPlayerId,
      username: `tester${n}`,
      stats: { ...stats },
    };
    n += 1;
  }
  return next;
}

export function createTerminalState(opts: {
  matchId: string;
  home: string;
  away: string;
  humans?: {
    playerId: string;
    username: string;
    country: string;
    side: Side;
    stats?: PlayerStats;
  }[];
  /** Named squad from president roster (field positions). */
  roster?: {
    home: Partial<Record<Position, string>>;
    away: Partial<Record<Position, string>>;
  };
  statsLookup?: StatsLookup;
  nowMs?: number;
  /**
   * SECRET TEST ONLY — one account drives every seat as tester1… with side tags.
   * Omit for normal matches (bots / real players).
   */
  testControlAll?: { playerId: string; stats: PlayerStats } | null;
  /**
   * PRIVATE 1v1 ONLY — admin Home XI vs player Away XI, flat stats.
   */
  privateDual?: {
    homeAdminId: string;
    awayPlayerId: string | null;
    stats: PlayerStats;
    /** Admin controls Home and Away in one tab. */
    solo?: boolean;
  } | null;
}): TerminalState {
  const now = opts.nowMs ?? Date.now();
  const rng = mulberry32(hashSeed(opts.matchId + ":kick"));
  let lineup = defaultLineup(
    opts.home,
    opts.away,
    opts.humans,
    opts.statsLookup,
  );
  if (opts.roster && !opts.testControlAll && !opts.privateDual) {
    for (const side of ["home", "away"] as Side[]) {
      const map = opts.roster[side];
      for (const pos of POSITIONS) {
        const name = map[pos];
        if (!name) continue;
        // Don't overwrite a signed-in human seat
        if (lineup[side][pos].kind === "human") continue;
        lineup[side][pos] = {
          kind: "bot",
          playerId: null,
          username: name,
          stats: seatStats(opts.statsLookup, null, name),
        };
      }
    }
  }
  let testPuppetPlayerId: string | null = null;
  let privateHomeAdminId: string | null = null;
  let privateAwayPlayerId: string | null = null;
  let privateSoloAdminId: string | null = null;
  if (opts.testControlAll) {
    lineup = applySecretTestPuppet(
      lineup,
      opts.testControlAll.playerId,
      opts.testControlAll.stats,
    );
    testPuppetPlayerId = opts.testControlAll.playerId;
  } else if (opts.privateDual) {
    lineup = applyPrivateDualControl(
      lineup,
      opts.privateDual.solo ? null : opts.privateDual.awayPlayerId,
      opts.privateDual.stats,
    );
    privateHomeAdminId = opts.privateDual.homeAdminId;
    privateAwayPlayerId = opts.privateDual.solo
      ? null
      : opts.privateDual.awayPlayerId;
    if (opts.privateDual.solo) {
      privateSoloAdminId = opts.privateDual.homeAdminId;
    }
  }
  const power = teamPowerFromLineup(lineup);
  const kickBody = opts.privateDual?.solo
    ? `Kickoff — ${opts.home} vs ${opts.away}. SOLO TEST: you control BOTH sides (tester1… · Home/Away). Flat 70 OVR.`
    : opts.privateDual
      ? `Kickoff — ${opts.home} vs ${opts.away}. PRIVATE 1v1: admin controls Home tester1…11, challenger controls Away. Flat 70 OVR.`
      : opts.testControlAll
        ? `Kickoff — ${opts.home} vs ${opts.away}. SECRET TEST: you control every seat (tester1… · Home/Away). Idle 2s=1'; 10s to choose.`
        : `Kickoff — ${opts.home} vs ${opts.away}. Idle clock 2s=1'; 10s to choose (clock frozen).`;
  return {
    version: 1,
    startedAtMs: now,
    possession: rng() < 0.5 ? "home" : "away",
    lineup,
    teamPower: power,
    pending: null,
    schedule: buildSchedule(opts.matchId),
    scheduleIndex: 0,
    clockPauseMs: 0,
    pauseStartedAtMs: null,
    testPuppetPlayerId,
    privateHomeAdminId,
    privateAwayPlayerId,
    privateSoloAdminId,
    log: [{ minute: 0, body: kickBody }],
  };
}

function resolveSeatStats(seat: Seat): PlayerStats {
  return seat.stats ?? DEFAULT_STATS;
}

function resolveTeamPower(state: TerminalState, side: Side): number {
  const stored = state.teamPower?.[side];
  if (typeof stored === "number") return stored;
  return teamPowerFromLineup(state.lineup)[side];
}

function optionSuccessRate(
  opt: Option,
  seat: Seat,
  enemyOverall: number,
): number | null {
  if (opt.successRate == null) return null;
  const action = opt.action ?? "short_pass";
  const actor = actorStatForAction(resolveSeatStats(seat), action);
  return effectiveSuccessRate(opt.successRate, actor, enemyOverall);
}

function actorSeat(state: TerminalState, side: Side, pos: Position): Seat {
  return state.lineup[side][pos];
}

function spawnEvent(
  state: TerminalState,
  minute: number,
  nowMs: number,
  matchId: string,
): TerminalState {
  const rng = mulberry32(hashSeed(`${matchId}:${minute}:${state.scheduleIndex}`));
  const side = state.possession;
  // ~28% of events become shot chances — keeps scores in football range
  const wantShot = rng() < 0.28;
  if (wantShot) {
    const pos = pick(rng, ATTACKERS);
    const seat = actorSeat(state, side, pos);
    const pending: PendingEvent = {
      id: `evt_${minute}_${pos}`,
      minute,
      kind: "shot",
      side,
      position: pos,
      options: shotOptions(),
      deadlineMs: nowMs + CHOICE_WINDOW_MS,
    };
    return {
      ...state,
      pending,
      log: [
        ...state.log,
        {
          minute,
          body: `${minute}' CHANCE — ${actorLabel(side, pos, seat.username)} has the ball in the box. A/B/C shoot · D pass it off.`,
        },
      ],
    };
  }

  const pos = pick(rng, [...MIDFIELD, ...ATTACKERS]);
  const seat = actorSeat(state, side, pos);
  const pending: PendingEvent = {
    id: `evt_${minute}_${pos}`,
    minute,
    kind: "build",
    side,
    position: pos,
    options: buildOptions(),
    deadlineMs: nowMs + CHOICE_WINDOW_MS,
  };
  return {
    ...state,
    pending,
    log: [
      ...state.log,
      {
        minute,
        body: `${minute}' ${actorLabel(side, pos, seat.username)} on the ball — choose A/B/C/D.`,
      },
    ],
  };
}

function botPick(pending: PendingEvent, matchId: string): ChoiceKey {
  const rng = mulberry32(hashSeed(`${matchId}:bot:${pending.id}`));
  if (pending.kind === "build") {
    // Prefer short pass / safe slightly
    const weights: ChoiceKey[] = ["A", "A", "A", "B", "C", "C", "D"];
    return pick(rng, weights);
  }
  if (pending.kind === "shot") {
    // Prefer corners; rarely abort
    const weights: ChoiceKey[] = ["A", "A", "B", "C", "C", "A", "C"];
    return pick(rng, weights);
  }
  // save — mix; slightly prefer middle historically? keep fair
  return pick(rng, ["A", "B", "C", "D"] as ChoiceKey[]);
}

export type AdvanceResult = {
  state: TerminalState;
  homeScore: number;
  awayScore: number;
  minute: number;
  finished: boolean;
  newLog: { minute: number; body: string }[];
};

/** Human timed out on build/shot — no action taken; chance wasted. */
function applyNoAction(
  state: TerminalState,
  homeScore: number,
  awayScore: number,
): AdvanceResult {
  const pending = state.pending!;
  const seat = actorSeat(state, pending.side, pending.position);
  const minute = pending.minute;
  const who = actorLabel(pending.side, pending.position, seat.username);
  const body =
    pending.kind === "shot"
      ? `${minute}' ${who} takes no shot — chance wasted.`
      : `${minute}' ${who} takes no action — play continues.`;
  const log = [{ minute, body }];
  return {
    state: {
      ...state,
      pending: null,
      log: [...state.log, ...log],
    },
    homeScore,
    awayScore,
    minute,
    finished: false,
    newLog: log,
  };
}

function applyChoice(
  state: TerminalState,
  choice: ChoiceKey,
  homeScore: number,
  awayScore: number,
  matchId: string,
  homeName: string,
  awayName: string,
  nowMs: number,
): AdvanceResult {
  const pending = state.pending!;
  const opt = pending.options.find((o) => o.key === choice) ?? pending.options[0]!;
  const seat = actorSeat(state, pending.side, pending.position);
  const log: { minute: number; body: string }[] = [];
  let hs = homeScore;
  let as = awayScore;
  let next: TerminalState = { ...state, pending: null };
  const minute = pending.minute;
  const team = pending.side === "home" ? homeName : awayName;
  const other: Side = pending.side === "home" ? "away" : "home";

  const who = actorLabel(pending.side, pending.position, seat.username);
  log.push({
    minute,
    body: `${minute}' ${who} picks ${choice} — ${opt.label}.`,
  });

  const enemyOverall = resolveTeamPower(state, other);

  if (pending.kind === "build") {
    const rate = optionSuccessRate(opt, seat, enemyOverall) ?? 0.6;
    const rng = mulberry32(hashSeed(`${matchId}:res:${pending.id}:${choice}`));
    const ok = rng() < rate;
    const pct = Math.round(rate * 100);
    if (ok) {
      log.push({
        minute,
        body: opt.abort
          ? `${minute}' Safe keep (${pct}%). ${team} reset possession.`
          : `${minute}' ${opt.label} connects (${pct}%). ${team} keep the ball.`,
      });
      next = { ...next, possession: pending.side };
    } else {
      log.push({
        minute,
        body: opt.abort
          ? `${minute}' Recycle fails (${pct}%). Turnover!`
          : `${minute}' ${opt.label} fails (${pct}%). Turnover!`,
      });
      next = { ...next, possession: other };
    }
  } else if (pending.kind === "shot") {
    if (opt.abort) {
      const rate = optionSuccessRate(opt, seat, enemyOverall) ?? 0.86;
      const rng = mulberry32(hashSeed(`${matchId}:res:${pending.id}:${choice}`));
      const ok = rng() < rate;
      const pct = Math.round(rate * 100);
      if (ok) {
        log.push({
          minute,
          body: `${minute}' ${who} lays it off (${pct}%) — chance gone.`,
        });
        next = { ...next, possession: pending.side };
      } else {
        log.push({
          minute,
          body: `${minute}' Lay-off fails (${pct}%). Turnover under pressure!`,
        });
        next = { ...next, possession: other };
      }
    } else {
      const lane = opt.shotLane ?? "M";
      const gk = actorSeat(state, other, "GK");
      const savePending: PendingEvent = {
        id: `${pending.id}_save`,
        minute,
        kind: "save",
        side: other,
        position: "GK",
        options: saveOptions(),
        deadlineMs: nowMs + CHOICE_WINDOW_MS,
        shotLane: lane,
        shooterName: seat.username,
      };
      log.push({
        minute,
        body: `${minute}' SHOT ${laneLabel(lane)} from ${who}! ${actorLabel(other, "GK", gk.username)} must dive.`,
      });
      // Keep the clock frozen until the keeper also acts (or times out).
      next = { ...next, pending: savePending };
    }
  } else if (pending.kind === "save") {
    const dive = opt.shotLane ?? "M";
    const shot = pending.shotLane ?? "M";
    const saved = dive === shot;
    // pending.side = keeper's side
    if (saved) {
      log.push({
        minute,
        body: `${minute}' SAVE! Keeper goes ${laneLabel(dive)} — smothers the ${laneLabel(shot)} shot.`,
      });
      next = { ...next, possession: pending.side };
    } else {
      if (pending.side === "home") as = awayScore + 1;
      else hs = homeScore + 1;
      const scorerTeam = pending.side === "home" ? awayName : homeName;
      log.push({
        minute,
        body: `${minute}' GOAL! ${pending.shooterName} goes ${laneLabel(shot)}, keeper dived ${laneLabel(dive)}. ${scorerTeam} score — ${homeName} ${hs}–${as} ${awayName}.`,
      });
      next = { ...next, possession: pending.side };
    }
  }

  next = { ...next, log: [...state.log, ...log] };
  return {
    state: next,
    homeScore: hs,
    awayScore: as,
    minute,
    finished: false,
    newLog: log,
  };
}

function settleAfterChoice(
  res: AdvanceResult,
  nowMs: number,
): AdvanceResult {
  let state = ensurePausedForHuman(res.state, nowMs);
  state = resumeClockIfIdle(state, nowMs);
  return { ...res, state, minute: minuteOf(state, nowMs) };
}

/**
 * Advance match to wall-clock time: resolve timeouts, spawn scheduled events.
 * Match minute freezes while a human decision is open (incl. shot→keeper chain).
 */
export function advanceTerminal(opts: {
  matchId: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  state: TerminalState;
  nowMs?: number;
}): AdvanceResult {
  const now = opts.nowMs ?? Date.now();
  let state = normalizeTerminalState(opts.state);
  state = ensurePausedForHuman(state, now);
  let hs = opts.homeScore;
  let as = opts.awayScore;
  const allNew: { minute: number; body: string }[] = [];

  // Resolve expired human pendings / any bot pending; chain shot → keeper
  for (let guard = 0; guard < 24; guard++) {
    if (!state.pending) break;
    const seat = actorSeat(
      state,
      state.pending.side,
      state.pending.position,
    );
    const expired = now >= state.pending.deadlineMs;
    if (seat.kind === "human" && !expired) break;

    let res: AdvanceResult;
    if (seat.kind === "human" && expired) {
      // Timeout: field player does nothing; keeper defaults to middle.
      if (state.pending.kind === "save") {
        const minute = state.pending.minute;
        const timedOut: TerminalState = {
          ...state,
          log: [
            ...state.log,
            {
              minute,
              body: `${minute}' ${seat.username} (GK) times out — stays MIDDLE.`,
            },
          ],
        };
        res = applyChoice(
          timedOut,
          KEEPER_TIMEOUT_CHOICE,
          hs,
          as,
          opts.matchId,
          opts.home,
          opts.away,
          now,
        );
        res = {
          ...res,
          newLog: [
            {
              minute,
              body: `${minute}' ${seat.username} (GK) times out — stays MIDDLE.`,
            },
            ...res.newLog,
          ],
        };
      } else {
        res = applyNoAction(state, hs, as);
      }
    } else {
      const choice = botPick(state.pending, opts.matchId);
      res = applyChoice(
        state,
        choice,
        hs,
        as,
        opts.matchId,
        opts.home,
        opts.away,
        now,
      );
    }

    res = settleAfterChoice(res, now);
    state = res.state;
    hs = res.homeScore;
    as = res.awayScore;
    allNew.push(...res.newLog);
  }

  const minute = minuteOf(state, now);

  // Spawn due events while no pending; bots resolve immediately (incl. save chain)
  while (!state.pending && state.scheduleIndex < state.schedule.length) {
    const due = state.schedule[state.scheduleIndex]!;
    if (minute < due) break;
    state = {
      ...spawnEvent(state, due, now, opts.matchId),
      scheduleIndex: state.scheduleIndex + 1,
    };
    state = ensurePausedForHuman(state, now);
    const last = state.log[state.log.length - 1];
    if (last) allNew.push(last);

    for (let guard = 0; guard < 24 && state.pending; guard++) {
      const seat = actorSeat(
        state,
        state.pending.side,
        state.pending.position,
      );
      if (seat.kind !== "bot") break;
      let res = applyChoice(
        state,
        botPick(state.pending, opts.matchId),
        hs,
        as,
        opts.matchId,
        opts.home,
        opts.away,
        now,
      );
      res = settleAfterChoice(res, now);
      state = res.state;
      hs = res.homeScore;
      as = res.awayScore;
      allNew.push(...res.newLog);
    }
  }

  const clockMinute = minuteOf(state, now);
  let finished = false;
  if (clockMinute >= MATCH_GAME_MINUTES && !state.pending) {
    finished = true;
    const body = `Full time: ${opts.home} ${hs}–${as} ${opts.away}.`;
    if (!state.log.some((l) => l.body.startsWith("Full time:"))) {
      state = {
        ...state,
        log: [...state.log, { minute: 90, body }],
      };
      allNew.push({ minute: 90, body });
    }
  }

  return {
    state,
    homeScore: hs,
    awayScore: as,
    minute: clockMinute,
    finished,
    newLog: allNew,
  };
}

function canControlSeat(
  state: TerminalState,
  seat: Seat,
  pendingSide: Side,
  opts: { playerId?: string | null; adminId?: string | null },
): boolean {
  if (seat.kind !== "human") return false;
  // Solo private self-test: one admin tab drives every seat on both sides.
  if (
    state.privateSoloAdminId &&
    opts.adminId &&
    opts.adminId === state.privateSoloAdminId
  ) {
    return true;
  }
  // Private 1v1: admin = Home XI, player = Away XI.
  if (
    state.privateHomeAdminId &&
    opts.adminId &&
    opts.adminId === state.privateHomeAdminId &&
    pendingSide === "home"
  ) {
    return true;
  }
  if (
    state.privateAwayPlayerId &&
    opts.playerId &&
    opts.playerId === state.privateAwayPlayerId &&
    pendingSide === "away"
  ) {
    return true;
  }
  if (opts.playerId && seat.playerId === opts.playerId) return true;
  // Secret-test puppet only — never used for normal cup matches.
  return !!(
    opts.playerId &&
    state.testPuppetPlayerId &&
    state.testPuppetPlayerId === opts.playerId
  );
}

export function submitChoice(opts: {
  matchId: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  state: TerminalState;
  playerId?: string | null;
  adminId?: string | null;
  choice: ChoiceKey;
  nowMs?: number;
}): AdvanceResult | { error: string } {
  const now = opts.nowMs ?? Date.now();
  const state = normalizeTerminalState(opts.state);
  const pending = state.pending;
  if (!pending) return { error: "No decision pending" };
  const seat = actorSeat(state, pending.side, pending.position);
  if (
    !canControlSeat(state, seat, pending.side, {
      playerId: opts.playerId,
      adminId: opts.adminId,
    })
  ) {
    return { error: "Not your decision" };
  }
  if (!pending.options.some((o) => o.key === opts.choice)) {
    return { error: "Invalid choice" };
  }
  const res = applyChoice(
    state,
    opts.choice,
    opts.homeScore,
    opts.awayScore,
    opts.matchId,
    opts.home,
    opts.away,
    now,
  );
  return settleAfterChoice(res, now);
}

export function toPublicTerminal(opts: {
  state: TerminalState;
  homeScore: number;
  awayScore: number;
  playerId?: string | null;
  adminId?: string | null;
  nowMs?: number;
}): PublicTerminal {
  const now = opts.nowMs ?? Date.now();
  const state = normalizeTerminalState(opts.state);
  const minute = minuteOf(state, now);
  const pending = state.pending;
  let publicPending: PublicTerminal["pending"] = null;
  if (pending) {
    const seat = actorSeat(state, pending.side, pending.position);
    const enemy: Side = pending.side === "home" ? "away" : "home";
    const enemyOverall = resolveTeamPower(state, enemy);
    publicPending = {
      id: pending.id,
      minute: pending.minute,
      kind: pending.kind,
      side: pending.side,
      position: pending.position,
      role: positionRole(pending.position),
      actor: seat.username,
      actorLabel: actorLabel(pending.side, pending.position, seat.username),
      options: pending.options.map((o) => {
        const rate = optionSuccessRate(o, seat, enemyOverall);
        return {
          key: o.key,
          label:
            rate == null ? o.label : `${o.label} (${Math.round(rate * 100)}%)`,
        };
      }),
      secondsLeft: Math.max(0, Math.ceil((pending.deadlineMs - now) / 1000)),
      youDecide: canControlSeat(state, seat, pending.side, {
        playerId: opts.playerId,
        adminId: opts.adminId,
      }),
    };
  }
  return {
    minute,
    clockLabel: clockLabel(minute),
    homeScore: opts.homeScore,
    awayScore: opts.awayScore,
    possession: state.possession,
    pending: publicPending,
    log: state.log.slice(-40),
    finished: minute >= 90 && !pending,
    lineup: publicLineupFromState(state),
    testPuppet: !!state.testPuppetPlayerId,
  };
}

/** Offline balance check — expected goals / match. */
export function simulateMatchScores(seed: string, n = 200) {
  const scores: number[] = [];
  const margins: number[] = [];
  for (let i = 0; i < n; i++) {
    const matchId = `${seed}-${i}`;
    let state = createTerminalState({
      matchId,
      home: "Home",
      away: "Away",
      nowMs: 1_000_000,
    });
    let hs = 0;
    let as = 0;
    // Jump to end in one advance by faking now
    const end = advanceTerminal({
      matchId,
      home: "Home",
      away: "Away",
      homeScore: hs,
      awayScore: as,
      state,
      nowMs: 1_000_000 + MATCH_GAME_MINUTES * REAL_MS_PER_GAME_MINUTE + 60_000,
    });
    // Need iterative advance because events need time for bot deadlines
    state = createTerminalState({
      matchId,
      home: "Home",
      away: "Away",
      nowMs: 1_000_000,
    });
    hs = 0;
    as = 0;
    for (let m = 0; m <= 95; m++) {
      const nowMs = 1_000_000 + m * REAL_MS_PER_GAME_MINUTE + 50;
      const res = advanceTerminal({
        matchId,
        home: "Home",
        away: "Away",
        homeScore: hs,
        awayScore: as,
        state,
        nowMs,
      });
      state = res.state;
      hs = res.homeScore;
      as = res.awayScore;
      if (res.finished) break;
      // If human-pending somehow, force deadline
      if (state.pending) {
        const res2 = advanceTerminal({
          matchId,
          home: "Home",
          away: "Away",
          homeScore: hs,
          awayScore: as,
          state,
          nowMs: state.pending.deadlineMs + 1,
        });
        state = res2.state;
        hs = res2.homeScore;
        as = res2.awayScore;
      }
    }
    scores.push(hs + as);
    margins.push(Math.abs(hs - as));
  }
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const avgMargin = margins.reduce((a, b) => a + b, 0) / margins.length;
  const max = Math.max(...scores);
  return { avgGoals: avg, avgMargin, maxGoals: max, samples: n };
}
