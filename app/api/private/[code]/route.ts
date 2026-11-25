import { err, json } from "@/lib/api";
import { getAdminSession, getPlayerSession } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { getMatchByPrivateCode } from "@/lib/match-public";
import { kickoffTerminal } from "@/lib/match-runtime";
import { DEFAULT_STATS } from "@/lib/stats";

type Ctx = { params: Promise<{ code: string }> };

type LobbyRow = {
  id: string;
  status: string;
  home_admin_id: string | null;
  away_player_id: string | null;
  home_ready: boolean;
  away_ready: boolean;
  home_country: string;
  away_country: string;
  private_code: string;
};

async function loadLobby(code: string): Promise<LobbyRow | null> {
  const rows = await sql<LobbyRow>(
    `select id, status, home_admin_id, away_player_id, home_ready, away_ready,
            home_country, away_country, private_code
     from matches
     where private_code = $1 and coalesce(is_private, false) = true
     limit 1`,
    [code.trim()],
  );
  return rows[0] ?? null;
}

function lobbyPayload(
  row: LobbyRow,
  role: "home" | "away" | "spectator" | null,
) {
  return {
    matchId: row.id,
    status: row.status,
    code: row.private_code,
    homeReady: row.home_ready,
    awayReady: row.away_ready,
    hasAway: !!row.away_player_id,
    role,
    youReady:
      role === "home"
        ? row.home_ready
        : role === "away"
          ? row.away_ready
          : false,
  };
}

/** Peek private lobby + match (advance when live). */
export async function GET(_req: Request, ctx: Ctx) {
  const { code } = await ctx.params;
  const row = await loadLobby(code);
  if (!row) return err("Wrong private code", 404);

  const admin = await getAdminSession();
  const player = await getPlayerSession();
  let role: "home" | "away" | "spectator" | null = null;
  if (admin && row.home_admin_id === admin.id) role = "home";
  else if (player && row.away_player_id === player.id) role = "away";
  else if (admin || player) role = "spectator";

  const match = await getMatchByPrivateCode(code, {
    playerId: player?.id ?? null,
    adminId: admin?.id ?? null,
    advance: row.status === "live",
  });

  return json({
    lobby: lobbyPayload(row, role),
    match,
    sessions: {
      admin: admin ? { id: admin.id, username: admin.username } : null,
      player: player
        ? { id: player.id, username: player.username }
        : null,
    },
  });
}

/**
 * Actions: join | ready | unready
 * Admin (home) / player (away) both must Ready before kickoff.
 */
export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const { code } = await ctx.params;
  const row = await loadLobby(code);
  if (!row) return err("Wrong private code", 404);

  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
  };
  const action = (body.action || "").toLowerCase();

  const admin = await getAdminSession();
  const player = await getPlayerSession();

  if (action === "join") {
    if (row.status !== "scheduled") {
      return err("Match already started", 409);
    }
    if (admin) {
      if (row.home_admin_id && row.home_admin_id !== admin.id) {
        return err("Another admin already claimed Home", 409);
      }
      await sql(
        `update matches set home_admin_id = $1, home_ready = false where id = $2`,
        [admin.id, row.id],
      );
    } else if (player) {
      if (row.away_player_id && row.away_player_id !== player.id) {
        return err("Another player already claimed Away", 409);
      }
      await sql(
        `update matches set away_player_id = $1, away_ready = false,
           away_country = coalesce(nullif(away_country,''), $2)
         where id = $3`,
        [player.id, row.away_country, row.id],
      );
    } else {
      return err("Sign in as admin (Home) or player (Away) first", 401);
    }
  } else if (action === "ready" || action === "unready") {
    if (row.status !== "scheduled") {
      return err("Match already started", 409);
    }
    const ready = action === "ready";
    if (admin && row.home_admin_id === admin.id) {
      await sql(`update matches set home_ready = $1 where id = $2`, [
        ready,
        row.id,
      ]);
    } else if (player && row.away_player_id === player.id) {
      await sql(`update matches set away_ready = $1 where id = $2`, [
        ready,
        row.id,
      ]);
    } else {
      return err("Join the lobby first", 403);
    }
  } else if (action === "solo") {
    // One-tab self-test: admin drives Home and Away.
    if (!admin) return err("Admin sign-in required for solo", 401);
    if (row.status !== "scheduled") {
      return err("Match already started", 409);
    }
    if (row.home_admin_id && row.home_admin_id !== admin.id) {
      return err("Another admin owns this lobby", 403);
    }
    await sql(
      `update matches set home_admin_id = $1, home_ready = true, away_ready = true
       where id = $2`,
      [admin.id, row.id],
    );
    await kickoffTerminal(row.id, row.home_country, row.away_country, [], {
      privateDual: {
        homeAdminId: admin.id,
        awayPlayerId: null,
        stats: DEFAULT_STATS,
        solo: true,
      },
    });
  } else if (action === "tick") {
    // fall through to return advanced match
  } else {
    return err("Unknown action", 400);
  }

  let latest = await loadLobby(code);
  if (!latest) return err("Lobby gone", 404);

  // Kick off when both ready (flat 70 OVR, dual control).
  if (
    latest.status === "scheduled" &&
    latest.home_ready &&
    latest.away_ready &&
    latest.home_admin_id &&
    latest.away_player_id
  ) {
    await kickoffTerminal(
      latest.id,
      latest.home_country,
      latest.away_country,
      [],
      {
        privateDual: {
          homeAdminId: latest.home_admin_id,
          awayPlayerId: latest.away_player_id,
          stats: DEFAULT_STATS,
        },
      },
    );
    latest = await loadLobby(code);
    if (!latest) return err("Lobby gone", 404);
  }

  let role: "home" | "away" | "spectator" | null = null;
  if (admin && latest.home_admin_id === admin.id) role = "home";
  else if (player && latest.away_player_id === player.id) role = "away";
  else if (admin || player) role = "spectator";

  const match = await getMatchByPrivateCode(code, {
    playerId: player?.id ?? null,
    adminId: admin?.id ?? null,
    advance: latest.status === "live",
  });

  return json({
    ok: true,
    lobby: lobbyPayload(latest, role),
    match,
  });
}
