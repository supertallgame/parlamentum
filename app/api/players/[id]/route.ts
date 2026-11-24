import { err, json } from "@/lib/api";
import { goldTowardPlayer } from "@/lib/bonus";
import { sql } from "@/lib/db";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const players = await sql<{
    id: string;
    username: string;
    country: string | null;
    color: string;
    overall: number;
    stat_pace: number;
    stat_shooting: number;
    stat_passing: number;
    stat_dribbling: number;
    stat_defending: number;
    stat_physical: number;
  }>(
    `select id, username, country, color,
            coalesce(overall, 70) as overall,
            coalesce(stat_pace, 70) as stat_pace,
            coalesce(stat_shooting, 70) as stat_shooting,
            coalesce(stat_passing, 70) as stat_passing,
            coalesce(stat_dribbling, 70) as stat_dribbling,
            coalesce(stat_defending, 70) as stat_defending,
            coalesce(stat_physical, 70) as stat_physical
     from players where id = $1`,
    [id],
  );
  const p = players[0];
  if (!p) return err("Player not found", 404);

  const gold = await goldTowardPlayer(p.id);
  return json({
    player: {
      id: p.id,
      username: p.username,
      country: p.country,
      color: p.color,
      stats: {
        pace: p.stat_pace,
        shooting: p.stat_shooting,
        passing: p.stat_passing,
        dribbling: p.stat_dribbling,
        defending: p.stat_defending,
        physical: p.stat_physical,
        overall: p.overall,
      },
      bonus: {
        acceptedGold: gold.accepted,
        pendingGold: gold.pending,
        remainingGold: gold.remaining,
        capped: gold.remaining < 25,
      },
    },
  });
}
