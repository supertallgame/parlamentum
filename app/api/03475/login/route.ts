import { cookies } from "next/headers";
import { err, json } from "@/lib/api";
import { COOKIE_MAX_AGE } from "@/lib/constants";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import {
  HIDDEN_CHAT_COOKIE,
  HIDDEN_CHAT_ROOM,
  roleForHiddenChatCode,
} from "@/lib/hidden-chat";
import { id, sessionToken } from "@/lib/ids";

export async function GET() {
  const jar = await cookies();
  const token = jar.get(HIDDEN_CHAT_COOKIE)?.value;
  if (!token) return json({ authed: false });

  const rows = await sql<{ role: string }>(
    `select role from hidden_chat_sessions
     where access_token = $1 and room = $2 limit 1`,
    [token, HIDDEN_CHAT_ROOM],
  );
  const row = rows[0];
  if (!row) return json({ authed: false });
  return json({ authed: true, role: row.role });
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const body = (await req.json().catch(() => null)) as { code?: string } | null;
  const role = roleForHiddenChatCode(body?.code ?? "");
  if (!role) return err("Wrong code", 401);

  const sessionId = id("hcs");
  const token = sessionToken();
  await sql(
    `insert into hidden_chat_sessions (id, room, role, access_token)
     values ($1,$2,$3,$4)`,
    [sessionId, HIDDEN_CHAT_ROOM, role, token],
  );

  const jar = await cookies();
  jar.set(HIDDEN_CHAT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });

  return json({ ok: true, role });
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const jar = await cookies();
  const token = jar.get(HIDDEN_CHAT_COOKIE)?.value;
  if (token) {
    await sql(`delete from hidden_chat_sessions where access_token = $1`, [
      token,
    ]);
  }
  jar.set(HIDDEN_CHAT_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return json({ ok: true });
}
