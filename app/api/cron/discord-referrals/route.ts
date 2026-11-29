import { err, json } from "@/lib/api";
import { syncDiscordReferrals } from "@/lib/discord-referrals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    // If unset, still allow Vercel Cron user-agent as a soft gate on production.
    const ua = req.headers.get("user-agent") || "";
    return ua.includes("vercel-cron");
  }
  const auth = req.headers.get("authorization") || "";
  return auth === `Bearer ${secret}`;
}

/** Periodic Discord invite sync for referral rewards. */
export async function GET(req: Request) {
  if (!authorized(req)) return err("Unauthorized", 401);
  const synced = await syncDiscordReferrals();
  if (!synced.ok) return err(synced.error, 502);
  return json({
    ok: true,
    created: synced.created,
    seenMembers: synced.seenMembers,
    inviteCount: synced.inviteCount,
    primed: synced.primed,
  });
}

export async function POST(req: Request) {
  return GET(req);
}
