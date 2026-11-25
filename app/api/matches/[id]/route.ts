import { err, json } from "@/lib/api";
import { getPlayerSession } from "@/lib/auth";
import { getMatchById } from "@/lib/match-public";

type Ctx = { params: Promise<{ id: string }> };

/** Public match room payload (non-secret). */
export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!id) return err("Not found", 404);
  const player = await getPlayerSession();
  const match = await getMatchById(id, {
    playerId: player?.id ?? null,
    advance: false,
  });
  if (!match) return err("Match not found", 404);
  return json({ match });
}

/** Advance a live public match (viewers / players polling the room). */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const { assertSameOrigin } = await import("@/lib/csrf");
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const { id } = await ctx.params;
  if (!id) return err("Not found", 404);
  const player = await getPlayerSession();
  const match = await getMatchById(id, {
    playerId: player?.id ?? null,
    advance: true,
  });
  if (!match) return err("Match not found", 404);
  return json({ match });
}
