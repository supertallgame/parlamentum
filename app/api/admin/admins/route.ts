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

  const body = (await req.json().catch(() => null)) as { username?: string } | null;
  const username = (body?.username || "").trim();
  if (!username) return err("Username required");

  const exists = await sql<{ id: string }>(
    `select id from admins where lower(username) = lower($1)`,
    [username],
  );
  if (exists[0]) return err("Already an admin");

  await sql(`insert into admins (id, username) values ($1, $2)`, [
    id("adm"),
    username,
  ]);
  return json({
    ok: true,
    username,
    note: "They log in at /admin with their username and the shared admin door code",
  });
}

export async function DELETE(req: Request) {
  let me;
  try {
    assertSameOrigin(req);
    me = await requireAdmin();
  } catch (e) {
    if (e instanceof Error && e.message.includes("Cross-site")) {
      return err("Cross-site request blocked", 403);
    }
    return err("Not signed in", 401);
  }

  const body = (await req.json().catch(() => null)) as { adminId?: string } | null;
  const adminId = body?.adminId;
  if (!adminId) return err("adminId required");
  if (adminId === me.id) return err("You cannot delete yourself");

  const count = await sql<{ n: number }>(`select count(*)::int as n from admins`);
  if ((count[0]?.n ?? 0) <= 1) return err("Cannot delete the last admin");

  await sql(`delete from admins where id = $1`, [adminId]);
  return json({ ok: true });
}
