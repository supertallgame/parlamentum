import { err, json } from "@/lib/api";
import { loginPlayerByCode, publicPlayer } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const body = (await req.json()) as { code?: string };
    const player = await loginPlayerByCode(body.code ?? "");
    return json({ ok: true, player: publicPlayer(player) });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Login failed", 401);
  }
}
