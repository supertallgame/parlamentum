import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { isNationColor, normalizeNationColor } from "@/lib/colors";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";
import { officialCountryColor } from "@/lib/countries";
import {
  normalizeStats,
  STAT_KEYS,
  type PlayerStats,
  type StatKey,
} from "@/lib/stats";

function normalizeCode(code: string) {
  return code.trim();
}

function normalizeCountry(country: string) {
  return country.trim();
}

function playerPayload(row: {
  id: string;
  username: string;
  invite_code: string;
  country: string | null;
  color: string;
  stat_pace: number;
  stat_shooting: number;
  stat_passing: number;
  stat_dribbling: number;
  stat_defending: number;
  stat_physical: number;
  overall: number;
}) {
  return {
    id: row.id,
    username: row.username,
    invite_code: row.invite_code,
    country: row.country,
    color: row.color,
    stats: {
      pace: row.stat_pace,
      shooting: row.stat_shooting,
      passing: row.stat_passing,
      dribbling: row.stat_dribbling,
      defending: row.stat_defending,
      physical: row.stat_physical,
      overall: row.overall,
    } satisfies PlayerStats,
  };
}

const PLAYER_COLS = `id, username, invite_code, country, color,
  coalesce(stat_pace, 70) as stat_pace,
  coalesce(stat_shooting, 70) as stat_shooting,
  coalesce(stat_passing, 70) as stat_passing,
  coalesce(stat_dribbling, 70) as stat_dribbling,
  coalesce(stat_defending, 70) as stat_defending,
  coalesce(stat_physical, 70) as stat_physical,
  coalesce(overall, 70) as overall`;

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await requireAdmin();
    const body = (await req.json()) as {
      username?: string;
      code?: string;
      country?: string;
      color?: string;
      stats?: Partial<Record<StatKey, number>>;
    };

    const username = (body.username ?? "").trim();
    const code = normalizeCode(body.code ?? "");
    const country = normalizeCountry(body.country ?? "");
    const official = officialCountryColor(country);
    const color = normalizeNationColor(
      body.color || official || "",
    );

    if (username.length < 2 || username.length > 32) {
      return err("Username must be 2–32 characters");
    }
    if (code.length < 4 || code.length > 32) {
      return err("Code must be 4–32 characters");
    }
    if (country.length < 2 || country.length > 48) {
      return err("Country must be 2–48 characters");
    }
    if (!isNationColor(color)) return err("Pick a palette color");
    if (body.stats) {
      for (const key of Object.keys(body.stats)) {
        if (!STAT_KEYS.includes(key as StatKey)) {
          return err(`Unknown stat: ${key}`);
        }
      }
    }
    const stats = normalizeStats(body.stats || null);

    const takenUser = await sql<{ id: string }>(
      `select id from players where lower(username) = lower($1)`,
      [username],
    );
    if (takenUser[0]) return err("Username already taken");

    const takenCode = await sql<{ id: string }>(
      `select id from players where invite_code = $1`,
      [code],
    );
    if (takenCode[0]) return err("That code is already in use");

    const playerId = id("plr");
    await sql(
      `insert into players (
         id, username, invite_code, country, color, joined_team_at,
         stat_pace, stat_shooting, stat_passing, stat_dribbling,
         stat_defending, stat_physical, overall
       ) values ($1, $2, $3, $4, $5, now(), $6, $7, $8, $9, $10, $11, $12)`,
      [
        playerId,
        username,
        code,
        country,
        color,
        stats.pace,
        stats.shooting,
        stats.passing,
        stats.dribbling,
        stats.defending,
        stats.physical,
        stats.overall,
      ],
    );

    const rows = await sql<Parameters<typeof playerPayload>[0]>(
      `select ${PLAYER_COLS} from players where id = $1`,
      [playerId],
    );
    return json({ ok: true, player: playerPayload(rows[0]!) });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed", 400);
  }
}

export async function PATCH(req: Request) {
  try {
    assertSameOrigin(req);
    await requireAdmin();
    const body = (await req.json()) as {
      id?: string;
      username?: string;
      code?: string;
      country?: string;
      color?: string;
      stats?: Partial<Record<StatKey, number>>;
    };

    const playerId = (body.id ?? "").trim();
    if (!playerId) return err("Player id required");

    const existing = await sql<Parameters<typeof playerPayload>[0]>(
      `select ${PLAYER_COLS} from players where id = $1`,
      [playerId],
    );
    if (!existing[0]) return err("Player not found", 404);
    const cur = existing[0];

    const username = (body.username ?? cur.username).trim();
    const code = normalizeCode(body.code ?? cur.invite_code);
    const country = normalizeCountry(body.country ?? cur.country ?? "");
    const color = normalizeNationColor(body.color ?? cur.color);

    if (username.length < 2 || username.length > 32) {
      return err("Username must be 2–32 characters");
    }
    if (code.length < 4 || code.length > 32) {
      return err("Code must be 4–32 characters");
    }
    if (country.length < 2 || country.length > 48) {
      return err("Country must be 2–48 characters");
    }
    if (!isNationColor(color)) return err("Pick a palette color");

    const takenUser = await sql<{ id: string }>(
      `select id from players where lower(username) = lower($1) and id <> $2`,
      [username, playerId],
    );
    if (takenUser[0]) return err("Username already taken");

    const takenCode = await sql<{ id: string }>(
      `select id from players where invite_code = $1 and id <> $2`,
      [code, playerId],
    );
    if (takenCode[0]) return err("That code is already in use");

    const nextStats = normalizeStats({
      pace: body.stats?.pace ?? cur.stat_pace,
      shooting: body.stats?.shooting ?? cur.stat_shooting,
      passing: body.stats?.passing ?? cur.stat_passing,
      dribbling: body.stats?.dribbling ?? cur.stat_dribbling,
      defending: body.stats?.defending ?? cur.stat_defending,
      physical: body.stats?.physical ?? cur.stat_physical,
    });

    // Reject unknown stat keys if stats object present
    if (body.stats) {
      for (const key of Object.keys(body.stats)) {
        if (!(STAT_KEYS as readonly string[]).includes(key)) {
          return err(`Unknown stat: ${key}`);
        }
      }
    }

    await sql(
      `update players
       set username = $1, invite_code = $2, country = $3, color = $4,
           joined_team_at = coalesce(joined_team_at, now()),
           stat_pace = $5, stat_shooting = $6, stat_passing = $7,
           stat_dribbling = $8, stat_defending = $9, stat_physical = $10,
           overall = $11
       where id = $12`,
      [
        username,
        code,
        country,
        color,
        nextStats.pace,
        nextStats.shooting,
        nextStats.passing,
        nextStats.dribbling,
        nextStats.defending,
        nextStats.physical,
        nextStats.overall,
        playerId,
      ],
    );

    const rows = await sql<Parameters<typeof playerPayload>[0]>(
      `select ${PLAYER_COLS} from players where id = $1`,
      [playerId],
    );
    return json({ ok: true, player: playerPayload(rows[0]!) });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed", 400);
  }
}

export async function DELETE(req: Request) {
  try {
    assertSameOrigin(req);
    await requireAdmin();
    const body = (await req.json()) as { id?: string };
    const playerId = (body.id ?? "").trim();
    if (!playerId) return err("Player id required");

    const deleted = await sql<{ id: string }>(
      `delete from players where id = $1 returning id`,
      [playerId],
    );
    if (!deleted[0]) return err("Player not found", 404);
    return json({ ok: true });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed", 400);
  }
}
