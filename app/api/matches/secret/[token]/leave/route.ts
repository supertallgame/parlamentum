import { err, json } from "@/lib/api";
import { getPlayerSession, logoutPlayerSession } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";

type Ctx = { params: Promise<{ token: string }> };

/**
 * Sign out the auto-claimed tester when leaving the secret watch page.
 */
export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const { token } = await ctx.params;
  if (!token || token.length < 8) return err("Invalid invite", 404);

  const rows = await sql<{
    is_secret: boolean;
    tester_player_id: string | null;
  }>(
    `select coalesce(is_secret, false) as is_secret, tester_player_id
     from matches where invite_token = $1 limit 1`,
    [token],
  );
  const row = rows[0];
  if (!row || !row.is_secret) return err("Match not found", 404);

  const player = await getPlayerSession();
  if (player && row.tester_player_id && player.id === row.tester_player_id) {
    await logoutPlayerSession();
  }

  return json({ ok: true });
}
