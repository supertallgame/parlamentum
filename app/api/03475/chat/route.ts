import { cookies } from "next/headers";
import { err, json } from "@/lib/api";
import { assertSameOrigin } from "@/lib/csrf";
import { sql } from "@/lib/db";
import {
  HIDDEN_CHAT_COOKIE,
  HIDDEN_CHAT_ROOM,
  isAllowedHiddenMedia,
  maxBytesForHiddenMedia,
  type HiddenChatRole,
} from "@/lib/hidden-chat";
import { id } from "@/lib/ids";

async function requireSession(): Promise<{
  role: HiddenChatRole;
} | null> {
  const jar = await cookies();
  const token = jar.get(HIDDEN_CHAT_COOKIE)?.value;
  if (!token) return null;
  const rows = await sql<{ role: string }>(
    `select role from hidden_chat_sessions
     where access_token = $1 and room = $2 limit 1`,
    [token, HIDDEN_CHAT_ROOM],
  );
  const row = rows[0];
  if (!row || (row.role !== "player" && row.role !== "admin")) return null;
  return { role: row.role };
}

export async function GET() {
  const session = await requireSession();
  if (!session) return err("Not signed in", 401);

  const messages = await sql<{
    id: string;
    sender_role: string;
    body: string;
    media_id: string | null;
    mime_type: string | null;
    filename: string | null;
    created_at: string;
  }>(
    `select m.id, m.sender_role, m.body, m.media_id,
            media.mime_type, media.filename,
            m.created_at::text as created_at
     from hidden_chat_messages m
     left join hidden_chat_media media on media.id = m.media_id
     where m.room = $1
     order by m.created_at asc
     limit 500`,
    [HIDDEN_CHAT_ROOM],
  );

  return json({
    role: session.role,
    messages: messages.map((m) => ({
      id: m.id,
      senderRole: m.sender_role,
      body: m.body,
      mediaId: m.media_id,
      mimeType: m.mime_type,
      filename: m.filename,
      createdAt: m.created_at,
    })),
  });
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
  } catch {
    return err("Cross-site request blocked", 403);
  }

  const session = await requireSession();
  if (!session) return err("Not signed in", 401);

  const contentType = req.headers.get("content-type") || "";
  let text = "";
  let mediaId: string | null = null;
  let mimeType: string | null = null;
  let filename: string | null = null;

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    text = String(form.get("body") || "").trim().slice(0, 2000);
    const file = form.get("file");
    if (file && typeof file !== "string" && "arrayBuffer" in file) {
      const f = file as File;
      const mime = (f.type || "").toLowerCase();
      const kind = isAllowedHiddenMedia(mime);
      if (!kind) {
        return err("Only images (jpg/png/webp/gif) or videos (mp4/webm/mov)");
      }
      const max = maxBytesForHiddenMedia(mime);
      if (f.size <= 0 || f.size > max) {
        return err(
          kind === "image"
            ? "Image must be under 5 MB"
            : "Video must be under 25 MB",
        );
      }
      const buf = Buffer.from(await f.arrayBuffer());
      mediaId = id("hcm");
      mimeType = mime;
      filename = (f.name || "upload").slice(0, 120);
      await sql(
        `insert into hidden_chat_media (
           id, room, mime_type, filename, size_bytes, data_base64
         ) values ($1,$2,$3,$4,$5,$6)`,
        [
          mediaId,
          HIDDEN_CHAT_ROOM,
          mime,
          filename,
          buf.length,
          buf.toString("base64"),
        ],
      );
    }
  } else {
    const body = (await req.json().catch(() => null)) as {
      body?: string;
    } | null;
    text = (body?.body || "").trim().slice(0, 2000);
  }

  if (!text && !mediaId) return err("Message or media required");

  const messageId = id("hcg");
  await sql(
    `insert into hidden_chat_messages (id, room, sender_role, body, media_id)
     values ($1,$2,$3,$4,$5)`,
    [messageId, HIDDEN_CHAT_ROOM, session.role, text, mediaId],
  );

  return json({
    ok: true,
    message: {
      id: messageId,
      senderRole: session.role,
      body: text,
      mediaId,
      mimeType,
      filename,
    },
  });
}
