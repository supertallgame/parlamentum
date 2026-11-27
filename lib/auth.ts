import { cookies } from "next/headers";
import {
  ADMIN_COOKIE,
  adminDoorCode,
  BOOTSTRAP_ADMIN_USERNAME,
  COOKIE_MAX_AGE,
  PLAYER_COOKIE,
  PRESIDENT_COOKIE,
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
  color: string;
  session_token: string | null;
  created_at: string;
  joined_team_at: string | null;
  stat_pace: number;
  stat_shooting: number;
  stat_passing: number;
  stat_dribbling: number;
  stat_defending: number;
  stat_physical: number;
  overall: number;
};

const PLAYER_SELECT = `id, username, invite_code, country, color, session_token,
  created_at::text as created_at, joined_team_at::text as joined_team_at,
  coalesce(stat_pace, 70) as stat_pace,
  coalesce(stat_shooting, 70) as stat_shooting,
  coalesce(stat_passing, 70) as stat_passing,
  coalesce(stat_dribbling, 70) as stat_dribbling,
  coalesce(stat_defending, 70) as stat_defending,
  coalesce(stat_physical, 70) as stat_physical,
  coalesce(overall, 70) as overall`;

export type PresidentRow = {
  id: string;
  username: string;
  country: string;
  access_code: string;
  session_token: string | null;
  created_at: string;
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
    `select ${PLAYER_SELECT} from players where session_token = $1`,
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

export async function loginPlayerByCode(code: string): Promise<PlayerRow> {
  const trimmed = code.trim();
  if (trimmed.length < 4) throw new Error("Enter your player code");

  const rows = await sql<PlayerRow>(
    `select ${PLAYER_SELECT} from players where invite_code = $1`,
    [trimmed],
  );
  const player = rows[0];
  if (!player) throw new Error("Wrong player code");
  if (!player.country) throw new Error("This account has no country yet");

  return establishPlayerSession(player);
}

/** Sign in a known player id (secret invite claim). */
export async function loginPlayerById(playerId: string): Promise<PlayerRow> {
  const rows = await sql<PlayerRow>(
    `select ${PLAYER_SELECT} from players where id = $1`,
    [playerId],
  );
  const player = rows[0];
  if (!player) throw new Error("Player not found");
  if (!player.country) throw new Error("This account has no country yet");
  return establishPlayerSession(player);
}

async function establishPlayerSession(player: PlayerRow): Promise<PlayerRow> {
  const token = sessionToken();
  await sql(
    `update players set session_token = $1, joined_team_at = coalesce(joined_team_at, now()) where id = $2`,
    [token, player.id],
  );
  await setCookie(PLAYER_COOKIE, token);
  return { ...player, session_token: token };
}

export async function logoutPlayerSession() {
  const player = await getPlayerSession();
  if (player) {
    await sql(`update players set session_token = null where id = $1`, [
      player.id,
    ]);
  }
  await clearCookie(PLAYER_COOKIE);
}

export async function getPresidentSession(): Promise<PresidentRow | null> {
  const jar = await cookies();
  const token = jar.get(PRESIDENT_COOKIE)?.value;
  if (!token) return null;
  const rows = await sql<PresidentRow>(
    `select id, username, country, access_code, session_token,
            created_at::text as created_at
     from presidents where session_token = $1`,
    [token],
  );
  return rows[0] ?? null;
}

async function establishPresidentSession(
  president: PresidentRow,
): Promise<PresidentRow> {
  const token = sessionToken();
  await sql(`update presidents set session_token = $1 where id = $2`, [
    token,
    president.id,
  ]);
  await setCookie(PRESIDENT_COOKIE, token);
  return { ...president, session_token: token };
}

export async function loginPresidentByCode(
  code: string,
): Promise<PresidentRow> {
  const trimmed = code.trim();
  if (trimmed.length < 4) throw new Error("Enter your president code");

  const rows = await sql<PresidentRow>(
    `select id, username, country, access_code, session_token,
            created_at::text as created_at
     from presidents where access_code = $1`,
    [trimmed],
  );
  const president = rows[0];
  if (!president) throw new Error("Wrong president code");

  return establishPresidentSession(president);
}

/** Same Cup username as a player (case-insensitive). */
export async function findPresidentByUsername(
  username: string,
): Promise<PresidentRow | null> {
  const rows = await sql<PresidentRow>(
    `select id, username, country, access_code, session_token,
            created_at::text as created_at
     from presidents where lower(username) = lower($1) limit 1`,
    [username.trim()],
  );
  return rows[0] ?? null;
}

/** Same Cup username as a president (case-insensitive). */
export async function findPlayerByUsername(
  username: string,
): Promise<PlayerRow | null> {
  const rows = await sql<PlayerRow>(
    `select ${PLAYER_SELECT} from players
     where lower(username) = lower($1) limit 1`,
    [username.trim()],
  );
  return rows[0] ?? null;
}

export async function playerHasPresidentRole(
  username: string,
): Promise<boolean> {
  return (await findPresidentByUsername(username)) != null;
}

export async function presidentHasPlayerRole(
  username: string,
): Promise<boolean> {
  const player = await findPlayerByUsername(username);
  return !!player?.country;
}

/**
 * Dual-role people (e.g. devonfan) can hop desks without re-entering codes.
 * Requires an active session for the role they are leaving; signs into the
 * other role when usernames match. Both cookies may stay active.
 */
export async function switchDeskRole(
  to: "player" | "president",
): Promise<{ player?: PlayerRow; president?: PresidentRow }> {
  if (to === "president") {
    const player = await getPlayerSession();
    if (!player) throw new Error("Sign in as a player first");
    const president = await findPresidentByUsername(player.username);
    if (!president) {
      throw new Error("No president account matches this username");
    }
    const signed = await establishPresidentSession(president);
    return { president: signed };
  }

  const president = await getPresidentSession();
  if (!president) throw new Error("Sign in as a president first");
  const player = await findPlayerByUsername(president.username);
  if (!player) {
    throw new Error("No player account matches this username");
  }
  if (!player.country) {
    throw new Error("Your player account has no country yet");
  }
  const signed = await establishPlayerSession(player);
  return { player: signed };
}

export async function requireAdmin(): Promise<AdminRow> {
  const admin = await getAdminSession();
  if (!admin) throw new Error("Not signed in as admin");
  return admin;
}

export async function requirePlayer(): Promise<PlayerRow> {
  const player = await getPlayerSession();
  if (!player) throw new Error("Not signed in as player");
  return player;
}

export async function requirePresident(): Promise<PresidentRow> {
  const president = await getPresidentSession();
  if (!president) throw new Error("Not signed in as president");
  return president;
}

export function publicPlayer(player: PlayerRow) {
  return {
    id: player.id,
    username: player.username,
    country: player.country,
    color: player.color,
    stats: {
      pace: player.stat_pace,
      shooting: player.stat_shooting,
      passing: player.stat_passing,
      dribbling: player.stat_dribbling,
      defending: player.stat_defending,
      physical: player.stat_physical,
      overall: player.overall,
    },
  };
}

export function publicPresident(p: PresidentRow) {
  return {
    id: p.id,
    username: p.username,
    country: p.country,
  };
}
