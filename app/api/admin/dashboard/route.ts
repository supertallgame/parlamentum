import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return err("Not signed in", 401);
  }

  const applications = await sql<{
    id: string;
    username: string;
    status: string;
    invite_code: string | null;
    created_at: string;
  }>(
    `select id, username, status, invite_code, created_at::text as created_at
     from applications order by created_at desc`,
  );

  const players = await sql<{
    id: string;
    username: string;
    invite_code: string;
    country: string | null;
    created_at: string;
  }>(
    `select id, username, invite_code, country, created_at::text as created_at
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

  const byCountry: Record<string, string[]> = {};
  for (const p of players) {
    const key = p.country || "Unassigned";
    byCountry[key] ??= [];
    byCountry[key].push(p.username);
  }

  return json({ applications, players, admins, matches, byCountry });
}
