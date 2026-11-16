import { cookies } from "next/headers";
import {
  ADMIN_COOKIE,
  adminDoorCode,
  BOOTSTRAP_ADMIN_USERNAME,
  COOKIE_MAX_AGE,
  PLAYER_COOKIE,
} from "@/lib/constants";
import { sql } from "@/lib/db";
import { id, sessionToken } from "@/lib/ids";

export type AdminRow = {
  id: string;
  username: string;
  created_at: string;
};

export type PlayerRow = {
  id: string;
  username: string;
  invite_code: string;
  country: string | null;
  session_token: string | null;
  created_at: string;
  joined_team_at: string | null;
};

export async function getAdminSession(): Promise<AdminRow | null> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const rows = await sql<AdminRow>(
    `select a.id, a.username, a.created_at::text as created_at
     from admin_sessions s
     join admins a on a.id = s.admin_id
     where s.token = $1`,
    [token],
  );
  return rows[0] ?? null;
}

export async function getPlayerSession(): Promise<PlayerRow | null> {
  const jar = await cookies();
  const token = jar.get(PLAYER_COOKIE)?.value;
  if (!token) return null;
  const rows = await sql<PlayerRow>(
    `select id, username, invite_code, country, session_token,
            created_at::text as created_at, joined_team_at::text as joined_team_at
     from players where session_token = $1`,
    [token],
  );
  return rows[0] ?? null;
}

export async function setCookie(name: string, value: string) {
  const jar = await cookies();
  jar.set(name, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
}

export async function clearCookie(name: string) {
  const jar = await cookies();
  jar.set(name, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function loginAdmin(username: string, code: string) {
  const name = username.trim();
  if (!name) throw new Error("Username required");
  const door = adminDoorCode();
  if (!door) throw new Error("Admin door code is not configured");
  if (code.trim() !== door) throw new Error("Wrong admin code");

  let rows = await sql<AdminRow>(
    `select id, username, created_at::text as created_at from admins where lower(username) = lower($1)`,
    [name],
  );

  if (!rows[0]) {
    if (name.toLowerCase() !== BOOTSTRAP_ADMIN_USERNAME.toLowerCase()) {
      throw new Error("Unknown admin. Ask an existing admin to add you.");
    }
    const adminId = id("adm");
    await sql(`insert into admins (id, username) values ($1, $2)`, [
      adminId,
      BOOTSTRAP_ADMIN_USERNAME,
    ]);
    rows = await sql<AdminRow>(
      `select id, username, created_at::text as created_at from admins where id = $1`,
      [adminId],
    );
  }

  const token = sessionToken();
  await sql(`insert into admin_sessions (token, admin_id) values ($1, $2)`, [
    token,
    rows[0].id,
  ]);
  await setCookie(ADMIN_COOKIE, token);
  return rows[0];
}

export async function requireAdmin(): Promise<AdminRow> {
  const admin = await getAdminSession();
  if (!admin) throw new Error("Not signed in as admin");
  return admin;
}
