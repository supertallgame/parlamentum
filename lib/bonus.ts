import {
  BONUS_GOLD_CAP_PER_PLAYER,
  BONUS_GOLD_PER_UPGRADE,
  BONUS_PAYMENT_HOURS,
} from "@/lib/bonus-constants";
import { sql } from "@/lib/db";
import { clampStat, computeOverall, STAT_KEYS, type StatKey } from "@/lib/stats";

export {
  BONUS_GOLD_CAP_PER_PLAYER,
  BONUS_GOLD_PER_UPGRADE,
  BONUS_PAYMENT_HOURS,
};

export type BonusStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "expired";

export function isStatKey(value: string): value is StatKey {
  return (STAT_KEYS as readonly string[]).includes(value);
}

/** Sum of gold already committed (accepted + still-open pending) toward a target. */
export async function goldTowardPlayer(targetPlayerId: string): Promise<{
  accepted: number;
  pending: number;
  remaining: number;
}> {
  await expireStaleBonusRequests();
  const rows = await sql<{ status: string; total: string }>(
    `select status, coalesce(sum(gold_amount), 0)::text as total
     from bonus_requests
     where target_player_id = $1 and status in ('accepted', 'pending')
     group by status`,
    [targetPlayerId],
  );
  let accepted = 0;
  let pending = 0;
  for (const r of rows) {
    const n = Number(r.total) || 0;
    if (r.status === "accepted") accepted = n;
    if (r.status === "pending") pending = n;
  }
  const remaining = Math.max(
    0,
    BONUS_GOLD_CAP_PER_PLAYER - accepted - pending,
  );
  return { accepted, pending, remaining };
}

export async function expireStaleBonusRequests(): Promise<number> {
  const rows = await sql<{ id: string }>(
    `update bonus_requests
     set status = 'expired', decided_at = now()
     where status = 'pending' and expires_at < now()
     returning id`,
  );
  return rows.length;
}

export async function applyBonusStat(
  playerId: string,
  statKey: StatKey,
): Promise<void> {
  const rows = await sql<{
    stat_pace: number;
    stat_shooting: number;
    stat_passing: number;
    stat_dribbling: number;
    stat_defending: number;
    stat_physical: number;
  }>(
    `select coalesce(stat_pace, 70) as stat_pace,
            coalesce(stat_shooting, 70) as stat_shooting,
            coalesce(stat_passing, 70) as stat_passing,
            coalesce(stat_dribbling, 70) as stat_dribbling,
            coalesce(stat_defending, 70) as stat_defending,
            coalesce(stat_physical, 70) as stat_physical
     from players where id = $1`,
    [playerId],
  );
  const p = rows[0];
  if (!p) throw new Error("Player not found");

  const next = {
    pace: p.stat_pace,
    shooting: p.stat_shooting,
    passing: p.stat_passing,
    dribbling: p.stat_dribbling,
    defending: p.stat_defending,
    physical: p.stat_physical,
  };
  next[statKey] = clampStat(next[statKey] + 1);
  const overall = computeOverall(next);

  await sql(
    `update players set
       stat_pace = $1, stat_shooting = $2, stat_passing = $3,
       stat_dribbling = $4, stat_defending = $5, stat_physical = $6,
       overall = $7
     where id = $8`,
    [
      next.pace,
      next.shooting,
      next.passing,
      next.dribbling,
      next.defending,
      next.physical,
      overall,
      playerId,
    ],
  );
}
