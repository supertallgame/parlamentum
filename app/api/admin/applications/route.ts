import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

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
    presidentCode?: string;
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

  if (!app.country) return err("Registration has no country");

  const code = (body?.presidentCode || "").trim();
  if (code.length < 4 || code.length > 32) {
    return err("Provide a president code (4–32 characters) when accepting");
  }

  const codeTaken = await sql<{ id: string }>(
    `select id from presidents where access_code = $1`,
    [code],
  );
  if (codeTaken[0]) return err("That president code is already in use");

  const countryTaken = await sql<{ id: string }>(
    `select id from presidents where lower(country) = lower($1)`,
    [app.country],
  );
  if (countryTaken[0]) {
    return err("That country already has a president");
  }

  await sql(
    `update applications set status = 'accepted', invite_code = $1, decided_at = now() where id = $2`,
    [code, applicationId],
  );

  await sql(
    `insert into presidents (id, username, country, access_code)
     values ($1, $2, $3, $4)`,
    [id("prs"), app.username, app.country, code],
  );

  return json({
    ok: true,
    status: "accepted",
    presidentCode: code,
    username: app.username,
    country: app.country,
  });
}
