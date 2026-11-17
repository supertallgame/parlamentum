import { err, json } from "@/lib/api";
import { getPlayerSession, requirePlayer } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

export async function GET() {
  const player = await getPlayerSession();
  if (!player) return err("Not signed in", 401);

  const messages = await sql<{
    id: string;
    body: string;
    created_at: string;
    username: string;
    country: string | null;
    color: string;
  }>(
    `select m.id, m.body, m.created_at::text as created_at,
            p.username, p.country, p.color
     from chat_messages m
     join players p on p.id = m.player_id
     order by m.created_at desc
     limit 80`,
  );

  return json({ messages: messages.reverse() });
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const player = await requirePlayer();
    const body = (await req.json()) as { body?: string };
    const text = (body.body ?? "").trim().slice(0, 280);
    if (text.length < 1) return err("Message required");

    const messageId = id("msg");
    await sql(
      `insert into chat_messages (id, player_id, body) values ($1, $2, $3)`,
      [messageId, player.id, text],
    );

    return json({
      ok: true,
      message: {
        id: messageId,
        body: text,
        username: player.username,
        country: player.country,
        color: player.color,
      },
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Failed", 400);
  }
}
