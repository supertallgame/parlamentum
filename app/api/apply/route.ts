import { err, json } from "@/lib/api";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }
  const body = (await req.json().catch(() => null)) as { username?: string } | null;
  const username = (body?.username || "").trim();
  if (!username || username.length < 2) return err("Enter a username");
  if (username.length > 32) return err("Username too long");

  const existing = await sql<{ status: string }>(
    `select status from applications where lower(username) = lower($1)`,
    [username],
  );
  if (existing[0]) {
    return json({
      ok: true,
      username,
      status: existing[0].status,
      message:
        existing[0].status === "pending"
          ? "Application already pending"
          : existing[0].status === "accepted"
            ? "Already accepted — get your invite code from an admin"
            : "Application was rejected",
    });
  }

  await sql(
    `insert into applications (id, username, status) values ($1, $2, 'pending')`,
    [id("app"), username],
  );
  return json({ ok: true, username, status: "pending" });
}
