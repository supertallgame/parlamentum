import { json } from "@/lib/api";
import { clearCookie, getAdminSession } from "@/lib/auth";
import { ADMIN_COOKIE } from "@/lib/constants";
import { sql } from "@/lib/db";
import { cookies } from "next/headers";

export async function POST() {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) {
    await sql(`delete from admin_sessions where token = $1`, [token]);
  }
  await getAdminSession().catch(() => null);
  await clearCookie(ADMIN_COOKIE);
  return json({ ok: true });
}
