import { err, json } from "@/lib/api";
import { getPlayerSession } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { getMatchByInviteToken } from "@/lib/match-public";

type Ctx = { params: Promise<{ token: string }> };

/** Read (and optionally advance) a match via invite token — for secret tests. */
export async function GET(_req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  if (!token || token.length < 8) return err("Invalid invite", 404);
  const player = await getPlayerSession();
  const match = await getMatchByInviteToken(token, {
    playerId: player?.id ?? null,
    advance: false,
  });
  if (!match) return err("Match not found", 404);
  return json({ match });
}

export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const { token } = await ctx.params;
  if (!token || token.length < 8) return err("Invalid invite", 404);

  const player = await getPlayerSession();
  // Anyone with the secret link may tick so the simulation keeps running.
  const match = await getMatchByInviteToken(token, {
    playerId: player?.id ?? null,
    advance: true,
  });
  if (!match) return err("Match not found", 404);
  return json({ match });
}
