import { err, json } from "@/lib/api";
import { getAdminSession } from "@/lib/auth";

export async function GET() {
  const admin = await getAdminSession();
  if (!admin) return err("Not signed in", 401);
  return json({ username: admin.username, id: admin.id });
}
