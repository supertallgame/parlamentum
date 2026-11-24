import { err, json } from "@/lib/api";
import { getPlayerSession, requirePlayer } from "@/lib/auth";
import {
  BONUS_GOLD_CAP_PER_PLAYER,
  BONUS_GOLD_PER_UPGRADE,
  BONUS_PAYMENT_HOURS,
  expireStaleBonusRequests,
  goldTowardPlayer,
  isStatKey,
} from "@/lib/bonus";
import { bonusPayInstructions } from "@/lib/bonus-constants";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

export async function GET() {
  await expireStaleBonusRequests();
  const player = await getPlayerSession();
  if (!player) return json({ requests: [], player: null });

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
    payer_id: string;
    payer_username: string;
  }>(
    `select r.id, r.status, r.stat_key, r.gold_amount,
            r.created_at::text as created_at,
            r.expires_at::text as expires_at,
            r.decided_at::text as decided_at,
            t.id as target_id, t.username as target_username,
            p.id as payer_id, p.username as payer_username
     from bonus_requests r
     join players t on t.id = r.target_player_id
     join players p on p.id = r.payer_player_id
     where r.payer_player_id = $1 or r.target_player_id = $1
     order by r.created_at desc
     limit 40`,
    [player.id],
  );

  return json({
    player: { id: player.id, username: player.username },
    requests: rows.map((r) => ({
      id: r.id,
      status: r.status,
      statKey: r.stat_key,
      goldAmount: r.gold_amount,
      createdAt: r.created_at,
      expiresAt: r.expires_at,
      decidedAt: r.decided_at,
      target: { id: r.target_id, username: r.target_username },
      payer: { id: r.payer_id, username: r.payer_username },
      chatOpen: r.status === "pending",
    })),
  });
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const payer = await requirePlayer();
    const body = (await req.json().catch(() => null)) as {
      targetPlayerId?: string;
      statKey?: string;
    } | null;

    const targetPlayerId = (body?.targetPlayerId || "").trim();
    const statKey = (body?.statKey || "").trim();
    if (!targetPlayerId) return err("targetPlayerId required");
    if (!isStatKey(statKey)) {
      return err("Pick a stat to upgrade (pace, shooting, …)");
    }

    const targets = await sql<{ id: string; username: string }>(
      `select id, username from players where id = $1`,
      [targetPlayerId],
    );
    if (!targets[0]) return err("Player not found", 404);

    const gold = await goldTowardPlayer(targetPlayerId);
    if (gold.remaining < BONUS_GOLD_PER_UPGRADE) {
      return err(
        `${targets[0].username} has hit the ${BONUS_GOLD_CAP_PER_PLAYER} gold bonus cap — no more upgrades`,
        409,
      );
    }

    const requestId = id("bon");
    const expiresAt = new Date(
      Date.now() + BONUS_PAYMENT_HOURS * 60 * 60 * 1000,
    ).toISOString();
    await sql(
      `insert into bonus_requests (
         id, target_player_id, payer_player_id, stat_key, gold_amount,
         status, expires_at
       ) values ($1, $2, $3, $4, $5, 'pending', $6::timestamptz)`,
      [
        requestId,
        targetPlayerId,
        payer.id,
        statKey,
        BONUS_GOLD_PER_UPGRADE,
        expiresAt,
      ],
    );

    await sql(
      `insert into bonus_messages (id, request_id, sender_kind, sender_player_id, body)
       values ($1, $2, 'player', $3, $4)`,
      [
        id("bmsg"),
        requestId,
        payer.id,
        `Bonus request opened: +1 ${statKey} for ${targets[0].username}. ${bonusPayInstructions(BONUS_GOLD_PER_UPGRADE, BONUS_PAYMENT_HOURS)}`,
      ],
    );

    return json({
      ok: true,
      request: {
        id: requestId,
        status: "pending",
        statKey,
        goldAmount: BONUS_GOLD_PER_UPGRADE,
        target: targets[0],
        chatOpen: true,
      },
    });
  } catch (e) {
    if (e instanceof Error && e.message.includes("Cross-site")) {
      return err("Cross-site request blocked", 403);
    }
    if (e instanceof Error && e.message.includes("Not signed in")) {
      return err("Sign in with your player code first to send a bonus", 401);
    }
    return err(e instanceof Error ? e.message : "Failed", 400);
  }
}
