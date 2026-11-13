"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import closedNightJson from "@/lib/closed-night.json";
import {
  CONTRACTS,
  GOLD_FLOOR,
  HELD_GOLD,
  START_GOLD,
  TARGET_LEVEL,
  TONIGHT_GOLD,
  applyContract,
  blockReason,
  freshPurse,
  netGold,
  streakLedger,
  xpToNext,
  type ClosedNight,
  type Purse,
  type Streak,
} from "@/lib/night";

const closedNight = closedNightJson as ClosedNight;

function gold(value: number) {
  return `${value.toLocaleString("en-GB")} gold`;
}

function Ledger({ streaks }: { streaks: Streak[] }) {
  return (
    <ScrollArea className="h-[28rem] pr-3">
      <ol className="space-y-2">
        {streaks.map((streak) => (
          <li
            key={`${streak.fromStep}-${streak.contractId}`}
            className="grid gap-1 rounded-lg border border-border/80 bg-background/40 px-3 py-2 sm:grid-cols-[1fr_auto]"
          >
            <div>
              <p className="font-medium">
                {streak.name}
                {streak.count > 1 ? ` × ${streak.count}` : ""}
              </p>
              <p className="text-sm text-muted-foreground">
                Steps {streak.fromStep}
                {streak.toStep !== streak.fromStep ? `–${streak.toStep}` : ""}
                {" · "}
                rank {streak.levelStart}
                {streak.levelEnd !== streak.levelStart
                  ? ` → ${streak.levelEnd}`
                  : ""}
              </p>
            </div>
            <p className="text-sm sm:text-right">
              <span className="text-amber-200">{gold(streak.goldEnd)}</span>
              <span className="block text-muted-foreground">
                +{streak.xp} xp
                {streak.spent > 0 ? ` · spent ${streak.spent}` : ""}
              </span>
            </p>
          </li>
        ))}
      </ol>
    </ScrollArea>
  );
}

export function NightBoard() {
  const closedStreaks = useMemo(
    () => streakLedger(closedNight.rows),
    [],
  );
  const [purse, setPurse] = useState<Purse | null>(null);
  const [liveStreaks, setLiveStreaks] = useState<Streak[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const playing = purse !== null;
  const shown = purse ?? closedNight.final;
  const contractCount = playing
    ? liveStreaks.reduce((sum, streak) => sum + streak.count, 0)
    : closedNight.steps;
  const done = shown.level >= TARGET_LEVEL;
  const needed = xpToNext(shown.level);
  const progress = done ? 100 : Math.round((shown.xp / needed) * 100);
  const streaks = playing ? liveStreaks : closedStreaks;

  function take(id: string) {
    if (!purse) return;
    const contract = CONTRACTS.find((item) => item.id === id);
    if (!contract) return;
    const reason = blockReason(purse, contract);
    if (reason) {
      setNotice(reason);
      return;
    }
    const next = applyContract(purse, contract);
    setPurse(next);
    setNotice(null);
    setLiveStreaks((current) => {
      const last = current[current.length - 1];
      const step = (last?.toStep ?? 0) + 1;
      if (last && last.contractId === id && last.levelEnd === purse.level) {
        return [
          ...current.slice(0, -1),
          {
            ...last,
            count: last.count + 1,
            toStep: step,
            goldEnd: next.gold,
            levelEnd: next.level,
            xp: last.xp + contract.xp,
            spent: last.spent + contract.cost,
            earned: last.earned + contract.payout,
          },
        ];
      }
      return [
        ...current,
        {
          contractId: id,
          name: contract.name,
          count: 1,
          fromStep: step,
          toStep: step,
          goldStart: purse.gold,
          goldEnd: next.gold,
          levelStart: purse.level,
          levelEnd: next.level,
          xp: contract.xp,
          spent: contract.cost,
          earned: contract.payout,
        },
      ];
    });
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm tracking-[0.18em] text-amber-200/80 uppercase">
            Night purse
          </p>
          <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">
            Rank {shown.level}
          </h1>
          <p className="mt-2 max-w-xl text-muted-foreground">
            The purse opened at {gold(START_GOLD)}: {gold(HELD_GOLD)} already
            in hand, plus {gold(TONIGHT_GOLD)} earned tonight. Spend the
            night&apos;s coin. Finish rank {TARGET_LEVEL} above {gold(GOLD_FLOOR)}.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={playing ? "outline" : "default"}
            onClick={() => {
              setPurse(null);
              setLiveStreaks([]);
              setNotice(null);
            }}
          >
            Closed night
          </Button>
          <Button
            variant={playing ? "default" : "outline"}
            onClick={() => {
              setPurse(freshPurse());
              setLiveStreaks([]);
              setNotice(null);
            }}
          >
            Take the contracts
          </Button>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Rank</CardDescription>
            <CardTitle className="font-serif text-3xl">
              {shown.level} / {TARGET_LEVEL}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Progress value={progress} />
            <p className="mt-2 text-sm text-muted-foreground">
              {done
                ? "The rank examination is signed."
                : `${shown.xp} / ${needed} xp toward the next rank`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Purse</CardDescription>
            <CardTitle className="font-serif text-3xl text-amber-200">
              {gold(shown.gold)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant={shown.gold > GOLD_FLOOR ? "secondary" : "destructive"}>
              {shown.gold > GOLD_FLOOR
                ? `Above ${GOLD_FLOOR}`
                : `At or under ${GOLD_FLOOR}`}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>
              {playing ? "This sitting" : "While you were out"}
            </CardDescription>
            <CardTitle className="font-serif text-3xl">
              {contractCount} {contractCount === 1 ? "contract" : "contracts"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {playing
              ? "Same rule: the purse stays above 1,400 after every job."
              : `Lowest purse on the closed night: ${gold(closedNight.lowestAfterFloor)}. Spent ${gold(closedNight.spent)}, earned ${gold(closedNight.earned)}.`}
          </CardContent>
        </Card>
      </section>

      {done && (
        <p className="rounded-lg border border-amber-200/30 bg-amber-200/10 px-4 py-3 text-amber-50">
          Rank 20, purse at {gold(shown.gold)}. That is above {gold(GOLD_FLOOR)}.
        </p>
      )}
      {notice && (
        <p className="rounded-lg border border-destructive/40 px-4 py-3 text-sm">
          {notice}
        </p>
      )}

      <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>Ledger</CardTitle>
            <CardDescription>
              {playing
                ? "Jobs you take land here, grouped when you repeat one."
                : "The night already ran. Rank 20 was the last line."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {streaks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No contracts yet. The purse is {gold(START_GOLD)} at rank 1.
              </p>
            ) : (
              <Ledger streaks={streaks} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contracts</CardTitle>
            <CardDescription>
              Training spends gold. Paid work puts it back. A job that would
              land on {GOLD_FLOOR} or less stays shut.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {CONTRACTS.map((contract) => {
              const reason = blockReason(shown, contract);
              const locked = !playing || reason !== null;
              return (
                <div
                  key={contract.id}
                  className={`rounded-lg border p-3 ${
                    playing && reason
                      ? "border-border/50 bg-background/30 opacity-80"
                      : "border-border/80"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{contract.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {contract.detail}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={locked ? "secondary" : "default"}
                      disabled={locked}
                      onClick={() => take(contract.id)}
                    >
                      {playing && reason ? "Shut" : "Take"}
                    </Button>
                  </div>
                  <p className="mt-2 text-sm">
                    Rank {contract.minLevel}+ · {contract.xp} xp ·{" "}
                    {netGold(contract) >= 0 ? "+" : ""}
                    {netGold(contract)} gold
                    {contract.cost > 0 ? ` (costs ${contract.cost})` : ""}
                  </p>
                  {playing && reason && (
                    <p className="mt-2 text-sm text-amber-200">{reason}</p>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
