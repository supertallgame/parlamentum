import { cookies } from "next/headers";
import { err } from "@/lib/api";
import { sql } from "@/lib/db";
import { HIDDEN_CHAT_COOKIE, HIDDEN_CHAT_ROOM } from "@/lib/hidden-chat";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const jar = await cookies();
  const token = jar.get(HIDDEN_CHAT_COOKIE)?.value;
  if (!token) return err("Not signed in", 401);

  const session = await sql<{ id: string }>(
    `select id from hidden_chat_sessions
     where access_token = $1 and room = $2 limit 1`,
    [token, HIDDEN_CHAT_ROOM],
  );
  if (!session[0]) return err("Not signed in", 401);

  const { id: mediaId } = await ctx.params;
  const rows = await sql<{
    mime_type: string;
    filename: string;
    data_base64: string;
  }>(
    `select mime_type, filename, data_base64
     from hidden_chat_media
     where id = $1 and room = $2 limit 1`,
    [mediaId, HIDDEN_CHAT_ROOM],
  );
  const media = rows[0];
  if (!media) return err("Not found", 404);

  const bytes = Buffer.from(media.data_base64, "base64");
  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": media.mime_type,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, max-age=3600",
      "Content-Disposition": `inline; filename="${media.filename.replace(/"/g, "")}"`,
    },
  });
}
