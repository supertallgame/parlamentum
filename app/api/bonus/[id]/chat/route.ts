import { err, json } from "@/lib/api";
import {
  getAdminSession,
  getPlayerSession,
  requireAdmin,
  requirePlayer,
} from "@/lib/auth";
import { expireStaleBonusRequests } from "@/lib/bonus";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

async function loadRequest(requestId: string) {
  await expireStaleBonusRequests();
  const rows = await sql<{
    id: string;
    status: string;
    target_player_id: string;
    payer_player_id: string;
    stat_key: string;
    gold_amount: number;
    expires_at: string;
  }>(
    `select id, status, target_player_id, payer_player_id, stat_key, gold_amount,
            expires_at::text as expires_at
     from bonus_requests where id = $1`,
    [requestId],
  );
  return rows[0] ?? null;
}

async function canAccess(
  request: {
    status: string;
    payer_player_id: string;
    target_player_id: string;
  },
): Promise<{ ok: true; as: "admin" | "player" } | { ok: false }> {
  const admin = await getAdminSession();
  if (admin) return { ok: true, as: "admin" };
  const player = await getPlayerSession();
  if (
    player &&
    (player.id === request.payer_player_id ||
      player.id === request.target_player_id)
  ) {
    return { ok: true, as: "player" };
  }
  return { ok: false };
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id: requestId } = await ctx.params;
  const request = await loadRequest(requestId);
  if (!request) return err("Request not found", 404);

  const access = await canAccess(request);
  if (!access.ok) return err("Not allowed", 403);

  const messages = await sql<{
    id: string;
    sender_kind: string;
    body: string;
    created_at: string;
    player_username: string | null;
    admin_username: string | null;
  }>(
    `select m.id, m.sender_kind, m.body, m.created_at::text as created_at,
            p.username as player_username,
            a.username as admin_username
     from bonus_messages m
     left join players p on p.id = m.sender_player_id
     left join admins a on a.id = m.sender_admin_id
     where m.request_id = $1
     order by m.created_at asc`,
    [requestId],
  );

  return json({
    request: {
      id: request.id,
      status: request.status,
      statKey: request.stat_key,
      goldAmount: request.gold_amount,
      expiresAt: request.expires_at,
      chatOpen: request.status === "pending",
    },
    messages: messages.map((m) => ({
      id: m.id,
      senderKind: m.sender_kind,
      body: m.body,
      createdAt: m.created_at,
      senderName:
        m.sender_kind === "admin"
          ? m.admin_username || "Admin"
          : m.player_username || "Player",
    })),
  });
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(req);
    const { id: requestId } = await ctx.params;
    const request = await loadRequest(requestId);
    if (!request) return err("Request not found", 404);
    if (request.status !== "pending") {
      return err("Chat is closed — this request was already decided", 409);
    }

    const body = (await req.json().catch(() => null)) as { body?: string } | null;
    const text = (body?.body || "").trim().slice(0, 500);
    if (text.length < 1) return err("Message required");

    const admin = await getAdminSession();
    if (admin) {
      await requireAdmin();
      const messageId = id("bmsg");
      await sql(
        `insert into bonus_messages
           (id, request_id, sender_kind, sender_admin_id, body)
         values ($1, $2, 'admin', $3, $4)`,
        [messageId, requestId, admin.id, text],
      );
      return json({
        ok: true,
        message: {
          id: messageId,
          senderKind: "admin",
          senderName: admin.username,
          body: text,
        },
      });
    }

    const player = await requirePlayer();
    if (
      player.id !== request.payer_player_id &&
      player.id !== request.target_player_id
    ) {
      return err("Not allowed", 403);
    }

    const messageId = id("bmsg");
    await sql(
      `insert into bonus_messages
         (id, request_id, sender_kind, sender_player_id, body)
       values ($1, $2, 'player', $3, $4)`,
      [messageId, requestId, player.id, text],
    );
    return json({
      ok: true,
      message: {
        id: messageId,
        senderKind: "player",
        senderName: player.username,
        body: text,
      },
    });
  } catch (e) {
    if (e instanceof Error && e.message.includes("Cross-site")) {
      return err("Cross-site request blocked", 403);
    }
    return err(e instanceof Error ? e.message : "Failed", 400);
  }
}
