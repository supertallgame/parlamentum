import { err, json } from "@/lib/api";
import { getPlayerSession } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const username = (url.searchParams.get("username") || "").trim();
  const player = await getPlayerSession();

  if (!username && !player) return err("username required", 400);

  const name = username || player!.username;
  const app = await sql<{
    status: string;
    invite_code: string | null;
  }>(
    `select status, invite_code from applications where lower(username) = lower($1)`,
    [name],
  );

  const p = await sql<{ country: string | null }>(
    `select country from players where lower(username) = lower($1)`,
    [name],
  );

  return json({
    username: name,
    application: app[0]
      ? { status: app[0].status, inviteCode: app[0].invite_code }
      : null,
    player: p[0] ? { country: p[0].country, signedIn: !!player && player.username.toLowerCase() === name.toLowerCase() } : null,
    sessionPlayer: player
      ? { username: player.username, country: player.country }
      : null,
  });
}
