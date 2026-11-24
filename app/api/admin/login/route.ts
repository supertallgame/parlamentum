import { err, json } from "@/lib/api";
import { loginAdmin } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/csrf";
import {
  assertNotLocked,
  clientKey,
  recordAuthFailure,
  recordAuthSuccess,
} from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const key = clientKey(req, "admin-login");
  try {
    assertNotLocked(key);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Locked out", 429);
  }

  const body = (await req.json().catch(() => null)) as {
    username?: string;
    code?: string;
  } | null;

  try {
    const admin = await loginAdmin(body?.username || "", body?.code || "");
    recordAuthSuccess(key);
    return json({ ok: true, username: admin.username });
  } catch (e) {
    recordAuthFailure(key);
    return err(e instanceof Error ? e.message : "Login failed", 401);
  }
}
