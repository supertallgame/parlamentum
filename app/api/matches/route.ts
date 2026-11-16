import { json } from "@/lib/api";
import { sql } from "@/lib/db";

export async function GET() {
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
     from matches
     where status in ('live', 'scheduled', 'finished')
     order by
       case status when 'live' then 0 when 'scheduled' then 1 else 2 end,
       created_at desc
     limit 20`,
  );

  const liveIds = matches.filter((m) => m.status === "live").map((m) => m.id);
  let events: {
    id: string;
    match_id: string;
    minute: number;
    body: string;
  }[] = [];

  if (liveIds.length) {
    const all: {
      id: string;
      match_id: string;
      minute: number;
      body: string;
    }[] = [];
    for (const mid of liveIds) {
      const rows = await sql<{
        id: string;
        match_id: string;
        minute: number;
        body: string;
      }>(
        `select id, match_id, minute, body from match_events where match_id = $1 order by created_at asc`,
        [mid],
      );
      all.push(...rows);
    }
    events = all;
  }

  const byMatch: Record<string, { minute: number; body: string }[]> = {};
  for (const e of events) {
    byMatch[e.match_id] ??= [];
    byMatch[e.match_id].push({ minute: e.minute, body: e.body });
  }

  return json({
    matches: matches.map((m) => ({
      id: m.id,
      home: m.home_country,
      away: m.away_country,
      status: m.status,
      homeScore: m.home_score,
      awayScore: m.away_score,
      minute: m.minute,
      events: byMatch[m.id] || [],
    })),
  });
}
