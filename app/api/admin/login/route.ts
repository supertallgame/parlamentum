import { err, json } from "@/lib/api";
import { loginAdmin } from "@/lib/auth";

export async function POST(req: Request) {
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
