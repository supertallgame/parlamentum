import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id, inviteCode } from "@/lib/ids";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await requireAdmin();
  } catch (e) {
    if (e instanceof Error && e.message.includes("Cross-site")) {
      return err("Cross-site request blocked", 403);
    }
    return err("Not signed in", 401);
  }

  const body = (await req.json().catch(() => null)) as {
    applicationId?: string;
    action?: "accept" | "reject";
  } | null;

  const applicationId = body?.applicationId;
  const action = body?.action;
  if (!applicationId || (action !== "accept" && action !== "reject")) {
    return err("applicationId and action required");
  }

  const apps = await sql<{
    id: string;
    username: string;
    country: string | null;
    status: string;
  }>(`select id, username, country, status from applications where id = $1`, [
    applicationId,
  ]);
  const app = apps[0];
  if (!app) return err("Application not found", 404);
  if (app.status !== "pending") return err("Already decided");

  if (action === "reject") {
    await sql(
      `update applications set status = 'rejected', decided_at = now() where id = $1`,
      [applicationId],
    );
    return json({ ok: true, status: "rejected" });
  }

  const code = inviteCode();
  await sql(
    `update applications set status = 'accepted', invite_code = $1, decided_at = now() where id = $2`,
    [code, applicationId],
  );

  const existing = await sql<{ id: string }>(
    `select id from players where lower(username) = lower($1)`,
    [app.username],
  );
  if (!existing[0]) {
    await sql(
      `insert into players (id, username, invite_code, country) values ($1, $2, $3, $4)`,
      [id("plr"), app.username, code, app.country],
    );
  } else {
    await sql(
      `update players set invite_code = $1, country = coalesce($2, country) where id = $3`,
      [code, app.country, existing[0].id],
    );
  }

  return json({
    ok: true,
    status: "accepted",
    inviteCode: code,
    username: app.username,
    country: app.country,
  });
}
