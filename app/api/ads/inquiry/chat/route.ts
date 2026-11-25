import { cookies } from "next/headers";
import { err, json } from "@/lib/api";
import { AD_COOKIE } from "@/lib/ad-constants";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import { id } from "@/lib/ids";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const jar = await cookies();
  const token = jar.get(AD_COOKIE)?.value;
  if (!token) return err("No advertising chat open", 401);

  const rows = await sql<{ id: string; status: string }>(
    `select id, status from ad_inquiries where access_token = $1 limit 1`,
    [token],
  );
  const inquiry = rows[0];
  if (!inquiry) return err("Inquiry not found", 404);
  if (inquiry.status === "closed") return err("This chat is closed", 409);

  const body = (await req.json().catch(() => null)) as { body?: string } | null;
  const text = (body?.body ?? "").trim().slice(0, 500);
  if (text.length < 1) return err("Message required");

  const messageId = id("adm");
  await sql(
    `insert into ad_messages (id, inquiry_id, sender_kind, body)
     values ($1,$2,'visitor',$3)`,
    [messageId, inquiry.id, text],
  );
  await sql(`update ad_inquiries set updated_at = now() where id = $1`, [
    inquiry.id,
  ]);

  return json({
    ok: true,
    message: {
      id: messageId,
      sender_kind: "visitor",
      body: text,
    },
  });
}
