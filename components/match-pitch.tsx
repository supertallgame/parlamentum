"use client";

type Seat = {
  position: string;
  role: string;
  username: string;
  side: "home" | "away";
  label: string;
  color?: string;
};

/** Rough formation slots for a classic 4-3-3 / 4-3-3-ish XI. */
const SLOT: Record<string, { x: number; y: number }> = {
  GK: { x: 50, y: 92 },
  LB: { x: 12, y: 72 },
  CB1: { x: 35, y: 75 },
  CB2: { x: 65, y: 75 },
  RB: { x: 88, y: 72 },
  CM1: { x: 22, y: 50 },
  CM2: { x: 50, y: 48 },
  CM3: { x: 78, y: 50 },
  LW: { x: 18, y: 22 },
  ST: { x: 50, y: 16 },
  RW: { x: 82, y: 22 },
};

type Props = {
  homeName: string;
  awayName: string;
  home: Seat[];
  away: Seat[];
  active?: { side: "home" | "away"; position: string } | null;
};

function SidePitch({
  title,
  seats,
  flip,
  activePos,
}: {
  title: string;
  seats: Seat[];
  flip?: boolean;
  activePos?: string | null;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs uppercase tracking-wider text-white/50">{title}</p>
      <div
        className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-emerald-500/30 bg-[radial-gradient(ellipse_at_center,_rgba(16,185,129,0.18),_transparent_55%),linear-gradient(180deg,#0a3d2a_0%,#062218_100%)]"
      >
        <div className="pointer-events-none absolute inset-3 rounded-lg border border-white/20" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20" />
        {seats.map((s) => {
          const slot = SLOT[s.position] ?? { x: 50, y: 50 };
          const y = flip ? 100 - slot.y : slot.y;
          const active = activePos === s.position;
          return (
            <div
              key={`${s.side}-${s.position}`}
              className={`absolute -translate-x-1/2 -translate-y-1/2 text-center ${
                active ? "z-10" : ""
              }`}
              style={{ left: `${slot.x}%`, top: `${y}%` }}
            >
              <div
                className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full border text-[10px] font-mono ${
                  active
                    ? "border-amber-300 bg-amber-400 text-black"
                    : "border-white/40 bg-black/55 text-white"
                }`}
                style={
                  !active && s.color
                    ? { borderColor: s.color, color: s.color }
                    : undefined
                }
              >
                {s.role}
              </div>
              <p
                className="mt-0.5 max-w-[4.5rem] truncate text-[10px] font-medium"
                style={{ color: s.color || "rgba(255,255,255,0.8)" }}
              >
                {s.username}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MatchPitch({
  homeName,
  awayName,
  home,
  away,
  active,
}: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SidePitch
        title={`${homeName} · Home`}
        seats={home}
        activePos={active?.side === "home" ? active.position : null}
      />
      <SidePitch
        title={`${awayName} · Away`}
        seats={away}
        flip
        activePos={active?.side === "away" ? active.position : null}
      />
    </div>
  );
}
