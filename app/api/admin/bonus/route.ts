import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import {
  applyBonusStat,
  expireStaleBonusRequests,
  isStatKey,
} from "@/lib/bonus";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return err("Not signed in", 401);
  }
  await expireStaleBonusRequests();

  const rows = await sql<{
    id: string;
    status: string;
    stat_key: string;
    gold_amount: number;
    created_at: string;
    expires_at: string;
    decided_at: string | null;
    target_id: string;
    target_username: string;
    target_country: string | null;
    payer_id: string;
    payer_username: string;
  }>(
    `select r.id, r.status, r.stat_key, r.gold_amount,
            r.created_at::text as created_at,
            r.expires_at::text as expires_at,
            r.decided_at::text as decided_at,
            t.id as target_id, t.username as target_username, t.country as target_country,
            p.id as payer_id, p.username as payer_username
     from bonus_requests r
     join players t on t.id = r.target_player_id
     join players p on p.id = r.payer_player_id
     order by
       case when r.status = 'pending' then 0 else 1 end,
       r.created_at desc
     limit 80`,
  );

  return json({
    requests: rows.map((r) => ({
      id: r.id,
      status: r.status,
      statKey: r.stat_key,
      goldAmount: r.gold_amount,
      createdAt: r.created_at,
      expiresAt: r.expires_at,
      decidedAt: r.decided_at,
      target: {
        id: r.target_id,
        username: r.target_username,
        country: r.target_country,
      },
      payer: { id: r.payer_id, username: r.payer_username },
      chatOpen: r.status === "pending",
    })),
  });
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const admin = await requireAdmin();
    const body = (await req.json().catch(() => null)) as {
      requestId?: string;
      action?: "accept" | "decline";
    } | null;

    const requestId = (body?.requestId || "").trim();
    const action = body?.action;
    if (!requestId || (action !== "accept" && action !== "decline")) {
      return err("requestId and action (accept|decline) required");
    }

    await expireStaleBonusRequests();

    const rows = await sql<{
      id: string;
      status: string;
      target_player_id: string;
      stat_key: string;
      gold_amount: number;
    }>(
      `select id, status, target_player_id, stat_key, gold_amount
       from bonus_requests where id = $1`,
      [requestId],
    );
    const request = rows[0];
    if (!request) return err("Request not found", 404);
    if (request.status !== "pending") {
      return err("Already decided or expired");
    }
    if (!isStatKey(request.stat_key)) {
      return err("Invalid stat on request");
    }

    if (action === "accept") {
      await applyBonusStat(request.target_player_id, request.stat_key);
      await sql(
        `update bonus_requests
         set status = 'accepted', decided_at = now(), decided_by_admin_id = $1
         where id = $2`,
        [admin.id, requestId],
      );
      await sql(
        `insert into bonus_messages
           (id, request_id, sender_kind, sender_admin_id, body)
         values ($1, $2, 'admin', $3, $4)`,
        [
          id("bmsg"),
          requestId,
          admin.id,
          `Accepted — payment confirmed. +1 ${request.stat_key} applied. Chat closed.`,
        ],
      );
      return json({ ok: true, status: "accepted" });
    }

    await sql(
      `update bonus_requests
       set status = 'declined', decided_at = now(), decided_by_admin_id = $1
       where id = $2`,
      [admin.id, requestId],
    );
    await sql(
      `insert into bonus_messages
         (id, request_id, sender_kind, sender_admin_id, body)
       values ($1, $2, 'admin', $3, $4)`,
      [
        id("bmsg"),
        requestId,
        admin.id,
        "Declined. Chat closed.",
      ],
    );
    return json({ ok: true, status: "declined" });
  } catch (e) {
    if (e instanceof Error && e.message.includes("Cross-site")) {
      return err("Cross-site request blocked", 403);
    }
    if (e instanceof Error && e.message.includes("Not signed in")) {
      return err("Not signed in", 401);
    }
    return err(e instanceof Error ? e.message : "Failed", 400);
  }
}
