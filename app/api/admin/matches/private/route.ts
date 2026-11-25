import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";
import { PRIVATE_AWAY, PRIVATE_HOME } from "@/lib/private-fixture";
import { randomBytes } from "node:crypto";

/**
 * Admin creates a private 1v1 lobby (hidden from the public board).
 * Share the code on /private — both sides ready up before kickoff.
 */
export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  let admin: { id: string; username: string };
  try {
    admin = await requireAdmin();
  } catch {
    return err("Not signed in", 401);
  }

  const matchId = id("mtc");
  const privateCode = randomBytes(4).toString("hex"); // 8 hex chars

  await sql(
    `insert into matches (
       id, home_country, away_country, status, is_private, private_code,
       home_admin_id, home_ready, away_ready, home_score, away_score, minute
     ) values ($1, $2, $3, 'scheduled', true, $4, $5, false, false, 0, 0, 0)`,
    [matchId, PRIVATE_HOME, PRIVATE_AWAY, privateCode, admin.id],
  );

  return json({
    ok: true,
    matchId,
    privateCode,
    path: "/private",
    note: "Hidden from the live board. Open /private, enter this code. You are Home; the challenger joins as Away. Both must Ready.",
  });
}
