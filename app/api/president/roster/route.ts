import { err, json } from "@/lib/api";
import { requirePresident } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import {
  addMember,
  assignPosition,
  listRoster,
  removeMember,
} from "@/lib/roster";
import { FIELD_POSITIONS, type FieldPosition } from "@/lib/positions";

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
    action?: "add" | "assign" | "remove";
    displayName?: string;
    memberId?: string;
    position?: string | null;
  } | null;

  try {
    if (body?.action === "add") {
      const member = await addMember(
        president.country,
        body.displayName || "",
      );
      return json({ ok: true, member, roster: await listRoster(president.country) });
    }
    if (body?.action === "remove") {
      if (!body.memberId) return err("memberId required");
      await removeMember(president.country, body.memberId);
      return json({ ok: true, roster: await listRoster(president.country) });
    }
    if (body?.action === "assign") {
      if (!body.memberId) return err("memberId required");
      const pos =
        body.position === null || body.position === "" || body.position === "bench"
          ? null
          : (body.position as FieldPosition);
      if (pos && !FIELD_POSITIONS.includes(pos)) return err("Invalid position");
      await assignPosition(president.country, body.memberId, pos);
      return json({ ok: true, roster: await listRoster(president.country) });
    }
    return err("action must be add, assign, or remove");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Roster update failed", 400);
  }
}
