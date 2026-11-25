import { err, json } from "@/lib/api";
import { sql } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

/** Public active ads for a match room (left rail). */
export async function GET(_req: Request, ctx: Ctx) {
  const { id: matchId } = await ctx.params;
  const match = await sql<{ id: string; status: string }>(
    `select id, status from matches
     where id = $1
       and coalesce(is_secret, false) = false
       and coalesce(is_private, false) = false
     limit 1`,
    [matchId],
  );
  if (!match[0]) return err("Match not found", 404);

  const ads = await sql<{
    id: string;
    headline: string;
    body: string;
    sponsor_name: string;
  }>(
    `select id, headline, body, sponsor_name
     from match_ads
     where match_id = $1 and active = true
     order by created_at asc`,
    [matchId],
  );

  return json({
    ads,
    matchLive: match[0].status === "live",
  });
}
