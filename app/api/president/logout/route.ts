import { json } from "@/lib/api";
import { clearCookie, getPresidentSession } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import { PRESIDENT_COOKIE } from "@/lib/constants";
import { sql } from "@/lib/db";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return json({ ok: true });
  }
  const president = await getPresidentSession();
  if (president) {
    await sql(`update presidents set session_token = null where id = $1`, [
      president.id,
    ]);
  }
  await clearCookie(PRESIDENT_COOKIE);
  return json({ ok: true });
}
