import { err, json } from "@/lib/api";
import { loginPlayerByCode, publicPlayer } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import {
  assertNotLocked,
  clientKey,
  recordAuthFailure,
  recordAuthSuccess,
} from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const key = clientKey(req, "player-login");
  try {
    assertNotLocked(key);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Locked out", 429);
  }

  try {
    const body = (await req.json()) as { code?: string };
    const player = await loginPlayerByCode(body.code ?? "");
    recordAuthSuccess(key);
    return json({ ok: true, player: publicPlayer(player) });
  } catch (e) {
    recordAuthFailure(key);
    return err(e instanceof Error ? e.message : "Login failed", 401);
  }
}
