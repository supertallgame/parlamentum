import { err, json } from "@/lib/api";
import { setCookie } from "@/lib/auth";
import { isCupCountry } from "@/lib/countries";
import { PLAYER_COOKIE } from "@/lib/constants";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { sessionToken } from "@/lib/ids";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }
  const body = (await req.json().catch(() => null)) as {
    username?: string;
    code?: string;
    country?: string;
  } | null;

  const username = (body?.username || "").trim();
  const code = (body?.code || "").trim().toUpperCase();
  const country = (body?.country || "").trim();

  if (!username || !code) return err("Username and code required");
  if (!country || !isCupCountry(country)) return err("Pick a valid country");

  const players = await sql<{
    id: string;
    username: string;
    invite_code: string;
    country: string | null;
  }>(
    `select id, username, invite_code, country from players
     where lower(username) = lower($1) and upper(invite_code) = $2`,
    [username, code],
  );
  const player = players[0];
  if (!player) return err("Wrong username or code", 401);

  if (player.country && player.country !== country) {
    return err(`Already locked to ${player.country}`);
  }

  const token = sessionToken();
  await sql(
    `update players set country = $1, session_token = $2, joined_team_at = coalesce(joined_team_at, now())
     where id = $3`,
    [country, token, player.id],
  );
  await setCookie(PLAYER_COOKIE, token);

  return json({
    ok: true,
    username: player.username,
    country,
  });
}
