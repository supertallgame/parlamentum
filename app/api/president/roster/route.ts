import { err, json } from "@/lib/api";
import { requirePresident } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { FIELD_POSITIONS, type FieldPosition } from "@/lib/positions";
import { assignPosition, listRoster } from "@/lib/roster";

export async function GET() {
  try {
    const president = await requirePresident();
    const roster = await listRoster(president.country);
    return json({ roster });
  } catch {
    return err("Not signed in", 401);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  let president;
  try {
    president = await requirePresident();
  } catch {
    return err("Not signed in", 401);
  }

  const body = (await req.json().catch(() => null)) as {
    action?: "assign";
    memberId?: string;
    position?: string | null;
  } | null;

  if (body?.action !== "assign") {
    return err("Presidents can only place players on positions");
  }
  if (!body.memberId) return err("memberId required");

  try {
    const pos =
      body.position === null ||
      body.position === "" ||
      body.position === "unassigned" ||
      body.position === "bench"
        ? null
        : (body.position as FieldPosition);
    if (pos && !FIELD_POSITIONS.includes(pos)) return err("Invalid position");
    await assignPosition(president.country, body.memberId, pos);
    return json({ ok: true, roster: await listRoster(president.country) });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Roster update failed", 400);
  }
}
