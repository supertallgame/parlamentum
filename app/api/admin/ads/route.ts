import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return err("Not signed in", 401);
  }

  const requests = await sql<{
    id: string;
    status: string;
    contact_name: string | null;
    sponsor_name: string | null;
    suggested_gold: number;
    preferred_match_id: string | null;
    created_at: string;
    updated_at: string;
  }>(
    `select id, status, contact_name, sponsor_name, suggested_gold,
            preferred_match_id, created_at::text as created_at,
            updated_at::text as updated_at
     from ad_inquiries
     order by updated_at desc
     limit 50`,
  );

  return json({ requests });
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await requireAdmin();
  } catch (e) {
    if (e instanceof Error && e.message.includes("Cross-site")) {
      return err("Cross-site request blocked", 403);
    }
    return err("Not signed in", 401);
  }

  const body = (await req.json().catch(() => null)) as {
    action?: string;
    inquiryId?: string;
    message?: string;
    matchId?: string;
    headline?: string;
    adBody?: string;
    sponsorName?: string;
    status?: string;
  } | null;

  const action = (body?.action || "").toLowerCase();
  const inquiryId = (body?.inquiryId || "").trim();
  if (!inquiryId) return err("inquiryId required");

  const admin = await requireAdmin();

  if (action === "chat") {
    const text = (body?.message || "").trim().slice(0, 500);
    if (!text) return err("Message required");
    const messageId = id("adm");
    await sql(
      `insert into ad_messages (id, inquiry_id, sender_kind, sender_admin_id, body)
       values ($1,$2,'admin',$3,$4)`,
      [messageId, inquiryId, admin.id, text],
    );
    await sql(`update ad_inquiries set updated_at = now() where id = $1`, [
      inquiryId,
    ]);
    return json({ ok: true, messageId });
  }

  if (action === "messages") {
    const messages = await sql<{
      id: string;
      sender_kind: string;
      body: string;
      created_at: string;
    }>(
      `select id, sender_kind, body, created_at::text as created_at
       from ad_messages where inquiry_id = $1 order by created_at asc`,
      [inquiryId],
    );
    return json({ messages });
  }

  if (action === "status") {
    const status = (body?.status || "").trim();
    if (!["open", "quoted", "paid", "closed"].includes(status)) {
      return err("Invalid status");
    }
    await sql(
      `update ad_inquiries set status = $1, updated_at = now() where id = $2`,
      [status, inquiryId],
    );
    return json({ ok: true });
  }

  if (action === "place") {
    const matchId = (body?.matchId || "").trim();
    const headline = (body?.headline || "").trim().slice(0, 80);
    const adBody = (body?.adBody || "").trim().slice(0, 280);
    const sponsorName = (body?.sponsorName || "").trim().slice(0, 64);
    if (!matchId || !headline || !sponsorName) {
      return err("matchId, headline, and sponsorName required");
    }
    const adId = id("mad");
    await sql(
      `insert into match_ads (
         id, match_id, inquiry_id, headline, body, sponsor_name, active
       ) values ($1,$2,$3,$4,$5,$6,true)`,
      [adId, matchId, inquiryId, headline, adBody, sponsorName],
    );
    await sql(
      `update ad_inquiries set status = 'paid', updated_at = now() where id = $1`,
      [inquiryId],
    );
    return json({ ok: true, adId });
  }

  return err("Unknown action", 400);
}
