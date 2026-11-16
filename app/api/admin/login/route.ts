import { err, json } from "@/lib/api";
import { loginAdmin } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }
  const body = (await req.json().catch(() => null)) as {
    username?: string;
    code?: string;
  } | null;
  try {
    const admin = await loginAdmin(body?.username || "", body?.code || "");
    return json({ ok: true, username: admin.username });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Login failed", 401);
  }
}
