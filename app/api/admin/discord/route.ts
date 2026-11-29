import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import {
  discordTokenConfigured,
  getBotUser,
  listActiveThreads,
  listBotGuilds,
  listChannelMessages,
  listGuildChannels,
  listPinnedMessages,
  listPublicArchivedThreads,
  summarizeMessage,
} from "@/lib/discord";

/**
 * Admin Discord bridge — read guilds, channels, history, pins, threads.
 * GET ?action=status|guilds|channels|messages|pins|threads|archived-threads
 *   &guildId=... &channelId=... &limit=50
 */
export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return err("Not signed in", 401);
  }

  if (!discordTokenConfigured()) {
    return err("DISCORD_BOT_TOKEN is not configured on this host", 503);
  }

  const url = new URL(req.url);
  const action = (url.searchParams.get("action") || "status").toLowerCase();
  const guildId = url.searchParams.get("guildId")?.trim() || "";
  const channelId = url.searchParams.get("channelId")?.trim() || "";
  const limit = Number(url.searchParams.get("limit") || "50");

  if (action === "status") {
    const me = await getBotUser();
    if (!me.ok) return err(me.error, me.status);
    const guilds = await listBotGuilds();
    if (!guilds.ok) return err(guilds.error, guilds.status);
    return json({
      ok: true,
      bot: { id: me.data.id, username: me.data.username },
      guildCount: guilds.data.length,
      guilds: guilds.data.map((g) => ({
        id: g.id,
        name: g.name,
        members: g.approximate_member_count ?? null,
      })),
    });
  }

  if (action === "guilds") {
    const guilds = await listBotGuilds();
    if (!guilds.ok) return err(guilds.error, guilds.status);
    return json({ ok: true, guilds: guilds.data });
  }

  if (action === "channels") {
    if (!guildId) return err("guildId required");
    const channels = await listGuildChannels(guildId);
    if (!channels.ok) return err(channels.error, channels.status);
    const named = channels.data
      .filter((c) => c.name)
      .map((c) => ({
        id: c.id,
        name: c.name,
        type: c.type,
        parentId: c.parent_id ?? null,
        topic: c.topic ?? null,
        position: c.position ?? 0,
      }))
      .sort((a, b) => a.position - b.position);
    return json({ ok: true, channels: named });
  }

  if (action === "messages") {
    if (!channelId) return err("channelId required");
    const messages = await listChannelMessages(channelId, limit);
    if (!messages.ok) return err(messages.error, messages.status);
    return json({
      ok: true,
      messages: messages.data.map(summarizeMessage),
    });
  }

  if (action === "pins") {
    if (!channelId) return err("channelId required");
    const pins = await listPinnedMessages(channelId);
    if (!pins.ok) return err(pins.error, pins.status);
    return json({
      ok: true,
      pins: pins.data.map(summarizeMessage),
    });
  }

  if (action === "threads") {
    if (!guildId) return err("guildId required");
    const threads = await listActiveThreads(guildId);
    if (!threads.ok) return err(threads.error, threads.status);
    const list = threads.data.threads || [];
    const filtered = channelId
      ? list.filter((t) => t.parent_id === channelId)
      : list;
    return json({
      ok: true,
      threads: filtered.map((t) => ({
        id: t.id,
        name: t.name,
        parentId: t.parent_id ?? null,
        messageCount: t.message_count ?? null,
        memberCount: t.member_count ?? null,
        lastMessageId: t.last_message_id ?? null,
      })),
    });
  }

  if (action === "archived-threads") {
    if (!channelId) return err("channelId required");
    const archived = await listPublicArchivedThreads(channelId);
    if (!archived.ok) return err(archived.error, archived.status);
    return json({
      ok: true,
      hasMore: archived.data.has_more,
      threads: (archived.data.threads || []).map((t) => ({
        id: t.id,
        name: t.name,
        parentId: t.parent_id ?? null,
        messageCount: t.message_count ?? null,
        lastMessageId: t.last_message_id ?? null,
      })),
    });
  }

  return err(
    "Unknown action (status|guilds|channels|messages|pins|threads|archived-threads)",
  );
}
