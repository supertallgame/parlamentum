import { err, json } from "@/lib/api";
import {
  getPlayerSession,
  getPresidentSession,
} from "@/lib/auth";
import { colorForCountry, colorsForCountries } from "@/lib/country-color";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

type Ctx = { params: Promise<{ id: string }> };

async function assertPublicMatch(matchId: string) {
  const rows = await sql<{ id: string }>(
    `select id from matches
     where id = $1
       and coalesce(is_secret, false) = false
       and coalesce(is_private, false) = false
     limit 1`,
    [matchId],
  );
  return rows[0] ?? null;
}

/** Public read — anyone can see match chat. */
export async function GET(_req: Request, ctx: Ctx) {
  const { id: matchId } = await ctx.params;
  if (!(await assertPublicMatch(matchId))) return err("Match not found", 404);

  const messages = await sql<{
    id: string;
    body: string;
    created_at: string;
    sender_kind: string;
    display_name: string;
    country: string | null;
  }>(
    `select id, body, created_at::text as created_at, sender_kind, display_name, country
     from match_chat_messages
     where match_id = $1
     order by created_at desc
     limit 100`,
    [matchId],
  );

  const reversed = messages.reverse();
  const colorMap = await colorsForCountries(
    reversed.map((m) => m.country || "").filter(Boolean),
  );
  return json({
    messages: reversed.map((m) => ({
      ...m,
      color: m.country ? colorMap[m.country] || null : null,
    })),
  });
}

/** Players and presidents can post; public viewers are read-only. */
export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const { id: matchId } = await ctx.params;
  if (!(await assertPublicMatch(matchId))) return err("Match not found", 404);

  const player = await getPlayerSession();
  const president = await getPresidentSession();
  if (!player && !president) {
    return err("Sign in as a player or president to chat", 401);
  }

  const body = (await req.json().catch(() => null)) as { body?: string } | null;
  const text = (body?.body ?? "").trim().slice(0, 280);
  if (text.length < 1) return err("Message required");

  const messageId = id("mcm");
  // Prefer president tag when both sessions somehow exist.
  if (president) {
    await sql(
      `insert into match_chat_messages (
         id, match_id, body, sender_kind, sender_president_id, display_name, country
       ) values ($1,$2,$3,'president',$4,$5,$6)`,
      [
        messageId,
        matchId,
        text,
        president.id,
        president.username,
        president.country,
      ],
    );
    const color = await colorForCountry(president.country);
    return json({
      ok: true,
      message: {
        id: messageId,
        body: text,
        sender_kind: "president",
        display_name: president.username,
        country: president.country,
        color,
      },
    });
  }

  await sql(
    `insert into match_chat_messages (
       id, match_id, body, sender_kind, sender_player_id, display_name, country
     ) values ($1,$2,$3,'player',$4,$5,$6)`,
    [
      messageId,
      matchId,
      text,
      player!.id,
      player!.username,
      player!.country,
    ],
  );
  const color = player!.country
    ? await colorForCountry(player!.country)
    : null;
  return json({
    ok: true,
    message: {
      id: messageId,
      body: text,
      sender_kind: "player",
      display_name: player!.username,
      country: player!.country,
      color,
    },
  });
}
