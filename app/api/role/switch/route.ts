import { err, json } from "@/lib/api";
import {
  publicPlayer,
  publicPresident,
  switchDeskRole,
} from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const body = (await req.json().catch(() => null)) as {
    to?: string;
  } | null;
  const to = body?.to;
  if (to !== "player" && to !== "president") {
    return err('to must be "player" or "president"');
  }

  try {
    const result = await switchDeskRole(to);
    return json({
      ok: true,
      to,
      player: result.player ? publicPlayer(result.player) : null,
      president: result.president
        ? publicPresident(result.president)
        : null,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Could not switch desk", 401);
  }
}
