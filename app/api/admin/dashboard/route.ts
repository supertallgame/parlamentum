import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { syncOfficialPlayerColors } from "@/lib/country-color";
import { sql } from "@/lib/db";

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return err("Not signed in", 401);
  }

  // Keep enlisted nations on their official Cup colors.
  await syncOfficialPlayerColors();

  const players = await sql<{
    id: string;
    username: string;
    invite_code: string;
    country: string | null;
    color: string;
    created_at: string;
    stat_pace: number;
    stat_shooting: number;
    stat_passing: number;
    stat_dribbling: number;
    stat_defending: number;
    stat_physical: number;
    overall: number;
  }>(
    `select id, username, invite_code, country, color,
            created_at::text as created_at,
            coalesce(stat_pace, 70) as stat_pace,
            coalesce(stat_shooting, 70) as stat_shooting,
            coalesce(stat_passing, 70) as stat_passing,
            coalesce(stat_dribbling, 70) as stat_dribbling,
            coalesce(stat_defending, 70) as stat_defending,
            coalesce(stat_physical, 70) as stat_physical,
            coalesce(overall, 70) as overall
     from players order by country nulls last, username`,
  );

  const admins = await sql<{
    id: string;
    username: string;
    created_at: string;
  }>(
    `select id, username, created_at::text as created_at from admins order by created_at`,
  );

  const matches = await sql<{
    id: string;
    home_country: string;
    away_country: string;
    status: string;
    home_score: number;
    away_score: number;
    minute: number;
  }>(
    `select id, home_country, away_country, status, home_score, away_score, minute
     from matches order by created_at desc`,
  );

  const registrations = await sql<{
    id: string;
    username: string;
    country: string | null;
    status: string;
    created_at: string;
  }>(
    `select id, username, country, status, created_at::text as created_at
     from applications
     where status = 'pending'
     order by created_at desc
     limit 50`,
  );

  const presidents = await sql<{
    id: string;
    username: string;
    country: string;
    access_code: string;
    created_at: string;
  }>(
    `select id, username, country, access_code, created_at::text as created_at
     from presidents
     order by country`,
  );

  const byCountry: Record<string, { username: string; color: string }[]> = {};
  for (const p of players) {
    const key = p.country || "Unassigned";
    byCountry[key] ??= [];
    byCountry[key].push({ username: p.username, color: p.color });
  }

  return json({
    players: players.map((p) => ({
      id: p.id,
      username: p.username,
      invite_code: p.invite_code,
      country: p.country,
      color: p.color,
      created_at: p.created_at,
      stats: {
        pace: p.stat_pace,
        shooting: p.stat_shooting,
        passing: p.stat_passing,
        dribbling: p.stat_dribbling,
        defending: p.stat_defending,
        physical: p.stat_physical,
        overall: p.overall,
      },
    })),
    admins,
    matches,
    byCountry,
    registrations,
    presidents,
  });
}
