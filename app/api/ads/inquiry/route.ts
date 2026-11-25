import { cookies } from "next/headers";
import { err, json } from "@/lib/api";
import { AD_COOKIE, AD_PAY_CONTACT } from "@/lib/ad-constants";
import { currentAdPricing } from "@/lib/ad-pricing";
import { COOKIE_MAX_AGE } from "@/lib/constants";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id, sessionToken } from "@/lib/ids";

async function setAdCookie(token: string) {
  const jar = await cookies();
  jar.set(AD_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
}

/** Open or resume an advertising inquiry chat (own cookie — does not touch player/admin login). */
export async function GET() {
  const pricing = await currentAdPricing();
  const jar = await cookies();
  const token = jar.get(AD_COOKIE)?.value;
  if (!token) {
    return json({ inquiry: null, messages: [], pricing });
  }

  const rows = await sql<{
    id: string;
    status: string;
    contact_name: string | null;
    sponsor_name: string | null;
    suggested_gold: number;
    preferred_match_id: string | null;
  }>(
    `select id, status, contact_name, sponsor_name, suggested_gold, preferred_match_id
     from ad_inquiries where access_token = $1 limit 1`,
    [token],
  );
  const inquiry = rows[0];
  if (!inquiry) {
    return json({ inquiry: null, messages: [], pricing });
  }

  const messages = await sql<{
    id: string;
    sender_kind: string;
    body: string;
    created_at: string;
  }>(
    `select id, sender_kind, body, created_at::text as created_at
     from ad_messages where inquiry_id = $1
     order by created_at asc`,
    [inquiry.id],
  );

  return json({
    inquiry,
    messages,
    pricing: { ...pricing, quotedGold: inquiry.suggested_gold },
  });
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const body = (await req.json().catch(() => ({}))) as {
    contactName?: string;
    sponsorName?: string;
    matchId?: string;
  };

  const jar = await cookies();
  const existing = jar.get(AD_COOKIE)?.value;
  if (existing) {
    const rows = await sql<{ id: string }>(
      `select id from ad_inquiries where access_token = $1 limit 1`,
      [existing],
    );
    if (rows[0]) {
      return json({
        ok: true,
        inquiryId: rows[0].id,
        resumed: true,
        pricing: await currentAdPricing(),
      });
    }
  }

  const pricing = await currentAdPricing();
  const inquiryId = id("adi");
  const token = sessionToken();
  const contact = (body.contactName || "").trim().slice(0, 48) || "Sponsor";
  const sponsor = (body.sponsorName || "").trim().slice(0, 64) || contact;
  const matchId = (body.matchId || "").trim() || null;

  await sql(
    `insert into ad_inquiries (
       id, access_token, status, contact_name, sponsor_name,
       suggested_gold, preferred_match_id
     ) values ($1,$2,'open',$3,$4,$5,$6)`,
    [
      inquiryId,
      token,
      contact,
      sponsor,
      pricing.suggestedGold,
      matchId,
    ],
  );

  const tierNote = pricing.scaled
    ? `Scaled rate (${pricing.countryCount} nations enlisted, threshold ${pricing.countryThreshold}).`
    : `Early-cup rate (${pricing.countryCount}/${pricing.countryThreshold} nations — bumps at ${pricing.countryThreshold}).`;

  await sql(
    `insert into ad_messages (id, inquiry_id, sender_kind, body)
     values ($1,$2,'admin',$3)`,
    [
      id("adm"),
      inquiryId,
      `Thanks for your interest. ${tierNote} Full match (${pricing.matchSeconds}s): ${pricing.suggestedGold}g (${pricing.goldPerSecond}g/s). Minimum ${pricing.minimumGold}g. 20s slot: ${pricing.example20sGold}g. An admin will confirm where to pay (usually message ${AD_PAY_CONTACT.username} in ${AD_PAY_CONTACT.region}, ${AD_PAY_CONTACT.country}).`,
    ],
  );

  await setAdCookie(token);

  return json({ ok: true, inquiryId, pricing });
}
