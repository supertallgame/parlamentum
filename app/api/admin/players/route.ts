import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { isNationColor, normalizeNationColor } from "@/lib/colors";
import { isCupCountry } from "@/lib/countries";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

function normalizeCode(code: string) {
  return code.trim();
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await requireAdmin();
    const body = (await req.json()) as {
      username?: string;
      code?: string;
      country?: string;
      color?: string;
    };

    const username = (body.username ?? "").trim();
    const code = normalizeCode(body.code ?? "");
    const country = (body.country ?? "").trim();
    const color = normalizeNationColor(body.color ?? "");

    if (username.length < 2 || username.length > 32) {
      return err("Username must be 2–32 characters");
    }
    if (code.length < 4 || code.length > 32) {
      return err("Code must be 4–32 characters");
    }
    if (!isCupCountry(country)) return err("Pick a cup country");
    if (!isNationColor(color)) return err("Pick a palette color");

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
      `insert into players (id, username, invite_code, country, color, joined_team_at)
       values ($1, $2, $3, $4, $5, now())`,
      [playerId, username, code, country, color],
    );

    return json({
      ok: true,
      player: { id: playerId, username, invite_code: code, country, color },
    });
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
    };

    const playerId = (body.id ?? "").trim();
    if (!playerId) return err("Player id required");

    const existing = await sql<{
      id: string;
      username: string;
      invite_code: string;
      country: string | null;
      color: string;
    }>(
      `select id, username, invite_code, country, color from players where id = $1`,
      [playerId],
    );
    if (!existing[0]) return err("Player not found", 404);

    const username = (body.username ?? existing[0].username).trim();
    const code = normalizeCode(body.code ?? existing[0].invite_code);
    const country = (body.country ?? existing[0].country ?? "").trim();
    const color = normalizeNationColor(body.color ?? existing[0].color);

    if (username.length < 2 || username.length > 32) {
      return err("Username must be 2–32 characters");
    }
    if (code.length < 4 || code.length > 32) {
      return err("Code must be 4–32 characters");
    }
    if (!isCupCountry(country)) return err("Pick a cup country");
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

    await sql(
      `update players
       set username = $1, invite_code = $2, country = $3, color = $4,
           joined_team_at = coalesce(joined_team_at, now())
       where id = $5`,
      [username, code, country, color, playerId],
    );

    return json({
      ok: true,
      player: { id: playerId, username, invite_code: code, country, color },
    });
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
