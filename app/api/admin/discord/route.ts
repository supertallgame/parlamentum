import { err, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import {
  createChannelMessage,
  createForumThread,
  discordTokenConfigured,
  discordProxy,
  getBotUser,
  getGuild,
  getGuildMember,
  listActiveThreads,
  listBotGuilds,
  listChannelMessages,
  listGuildChannels,
  listGuildMembers,
  listGuildRoles,
  listPinnedMessages,
  listPublicArchivedThreads,
  searchGuildMembers,
  summarizeMember,
  summarizeMessage,
} from "@/lib/discord";
import {
  backfillHistoricalReferrals,
  reopenUnpaidReferrals,
  setupReferralSystem,
  syncDiscordReferrals,
} from "@/lib/discord-referrals";
import {
  refreshOpenPlayerApplyTickets,
  setupApplyTicketPanel,
  setupFriendlyTicketPanel,
  setupSupportTicketPanel,
} from "@/lib/discord-tickets";

/**
 * Admin Discord bridge — guilds, channels, history, pins, threads, members, roles.
 * GET ?action=status|guilds|channels|messages|pins|threads|archived-threads|members|member|search-members|roles|guild
 *   &guildId=... &channelId=... &userId=... &query=... &after=... &limit=50
 * POST { action: "send-message"|"create-thread"|"proxy"|"setup-friendly-tickets"|"setup-support-tickets"|"setup-apply-tickets", ... }
 *
 * Intents used via REST:
 * - Message Content → message bodies
 * - Server Members → member list / search
 * Presence Intent is Gateway-only (no REST presence fetch on this bridge).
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
  const userId = url.searchParams.get("userId")?.trim() || "";
  const query = url.searchParams.get("query")?.trim() || "";
  const after = url.searchParams.get("after")?.trim() || "";
  const limit = Number(url.searchParams.get("limit") || "50");

  if (action === "status") {
    const me = await getBotUser();
    if (!me.ok) return err(me.error, me.status);
    const guilds = await listBotGuilds();
    if (!guilds.ok) return err(guilds.error, guilds.status);
    return json({
      ok: true,
      bot: { id: me.data.id, username: me.data.username },
      intents: {
        messageContent: "rest",
        serverMembers: "rest",
        presence: "gateway-only-not-bridged",
      },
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

  if (action === "guild") {
    if (!guildId) return err("guildId required");
    const guild = await getGuild(guildId);
    if (!guild.ok) return err(guild.error, guild.status);
    return json({
      ok: true,
      guild: {
        id: guild.data.id,
        name: guild.data.name,
        ownerId: guild.data.owner_id,
        description: guild.data.description ?? null,
        memberCount: guild.data.approximate_member_count ?? null,
        /** Approximate online count when Discord returns it (not live presence stream). */
        presenceCount: guild.data.approximate_presence_count ?? null,
      },
    });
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

  if (action === "members") {
    if (!guildId) return err("guildId required");
    const members = await listGuildMembers(guildId, limit, after || undefined);
    if (!members.ok) return err(members.error, members.status);
    return json({
      ok: true,
      members: members.data.map(summarizeMember),
      nextAfter: members.data.at(-1)?.user?.id ?? null,
    });
  }

  if (action === "member") {
    if (!guildId || !userId) return err("guildId and userId required");
    const member = await getGuildMember(guildId, userId);
    if (!member.ok) return err(member.error, member.status);
    return json({ ok: true, member: summarizeMember(member.data) });
  }

  if (action === "search-members") {
    if (!guildId || !query) return err("guildId and query required");
    const members = await searchGuildMembers(guildId, query, limit);
    if (!members.ok) return err(members.error, members.status);
    return json({
      ok: true,
      members: members.data.map(summarizeMember),
    });
  }

  if (action === "roles") {
    if (!guildId) return err("guildId required");
    const roles = await listGuildRoles(guildId);
    if (!roles.ok) return err(roles.error, roles.status);
    return json({
      ok: true,
      roles: roles.data
        .map((r) => ({
          id: r.id,
          name: r.name,
          position: r.position,
          managed: r.managed,
          mentionable: r.mentionable,
          permissions: r.permissions,
          color: r.color,
        }))
        .sort((a, b) => b.position - a.position),
    });
  }

  return err(
    "Unknown action (status|guilds|guild|channels|messages|pins|threads|archived-threads|members|member|search-members|roles)",
  );
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return err("Not signed in", 401);
  }

  if (!discordTokenConfigured()) {
    return err("DISCORD_BOT_TOKEN is not configured on this host", 503);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return err("Invalid JSON body");
  }

  const action = String(body.action || "").toLowerCase();

  if (action === "send-message") {
    const channelId = String(body.channelId || "").trim();
    const content = String(body.content || "").trim();
    if (!channelId) return err("channelId required");
    if (!content) return err("content required");
    if (content.length > 2000) return err("content exceeds Discord's 2000 character limit");

    const sent = await createChannelMessage(channelId, content);
    if (!sent.ok) return err(sent.error, sent.status);
    return json({
      ok: true,
      message: {
        id: sent.data.id,
        channelId: sent.data.channel_id,
        content: sent.data.content,
        timestamp: sent.data.timestamp,
      },
    });
  }

  if (action === "create-thread") {
    const channelId = String(body.channelId || "").trim();
    const name = String(body.name || "").trim();
    const content = String(body.content || "").trim();
    if (!channelId) return err("channelId required");
    if (!name) return err("name required");
    if (!content) return err("content required");
    if (name.length > 100) return err("name exceeds Discord's 100 character limit");
    if (content.length > 2000) return err("content exceeds Discord's 2000 character limit");

    const created = await createForumThread(channelId, name, content);
    if (!created.ok) return err(created.error, created.status);
    return json({
      ok: true,
      thread: {
        id: created.data.id,
        name: created.data.name,
        parentId: created.data.parent_id ?? null,
      },
    });
  }

  if (action === "proxy") {
    const path = String(body.path || "").trim();
    const method = String(body.method || "GET").trim().toUpperCase();
    const payload = body.body;

    if (!path) return err("path required");
    if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      return err("method must be GET, POST, PUT, PATCH, or DELETE");
    }

    const proxied = await discordProxy(path, {
      method,
      body:
        payload == null || method === "GET"
          ? undefined
          : JSON.stringify(payload),
    });
    if (!proxied.ok) return err(proxied.error, proxied.status);
    return json({
      ok: true,
      path,
      method,
      data: proxied.data,
    });
  }

  if (action === "setup-friendly-tickets") {
    const setup = await setupFriendlyTicketPanel();
    if (!setup.ok) return err(setup.error, 502);
    return json({
      ok: true,
      categoryId: setup.categoryId,
      panelChannelId: setup.panelChannelId,
      messageId: setup.messageId,
      interactionsUrl:
        "(clear in Discord Developer Portal — use npm run bot:pc on your PC)",
    });
  }

  if (action === "setup-support-tickets") {
    const setup = await setupSupportTicketPanel();
    if (!setup.ok) return err(setup.error, 502);
    return json({
      ok: true,
      categoryId: setup.categoryId,
      panelChannelId: setup.panelChannelId,
      messageId: setup.messageId,
      interactionsUrl:
        "(clear in Discord Developer Portal — use npm run bot:pc on your PC)",
    });
  }

  if (action === "setup-apply-tickets") {
    const setup = await setupApplyTicketPanel();
    if (!setup.ok) return err(setup.error, 502);
    return json({
      ok: true,
      categoryId: setup.categoryId,
      panelChannelId: setup.panelChannelId,
      messageId: setup.messageId,
      interactionsUrl:
        "(clear in Discord Developer Portal — use npm run bot:pc on your PC)",
    });
  }

  if (action === "refresh-player-apply-tickets") {
    const refreshed = await refreshOpenPlayerApplyTickets();
    if (!refreshed.ok) return err(refreshed.error, 502);
    return json({
      ok: true,
      count: refreshed.count,
      updated: refreshed.updated,
      failed: refreshed.failed,
    });
  }

  if (action === "setup-referrals") {
    const setup = await setupReferralSystem();
    if (!setup.ok) return err(setup.error, 502);
    return json({
      ok: true,
      categoryId: setup.categoryId,
      panelChannelId: setup.panelChannelId,
      messageId: setup.messageId,
      primedMembers: setup.primedMembers,
      primedInvites: setup.primedInvites,
    });
  }

  if (action === "sync-referrals") {
    const synced = await syncDiscordReferrals();
    if (!synced.ok) return err(synced.error, 502);
    return json({
      ok: true,
      created: synced.created,
      seenMembers: synced.seenMembers,
      inviteCount: synced.inviteCount,
      primed: synced.primed,
    });
  }

  if (action === "backfill-referrals") {
    const filled = await backfillHistoricalReferrals();
    if (!filled.ok) return err(filled.error, 502);
    return json({ ok: true, created: filled.created });
  }

  if (action === "reopen-unpaid-referrals") {
    const reopened = await reopenUnpaidReferrals();
    if (!reopened.ok) return err("Failed to reopen unpaid referrals", 502);
    return json({
      ok: true,
      reopened: reopened.reopened,
      tickets: reopened.tickets,
    });
  }

  return err(
    "Unknown action (send-message|create-thread|proxy|setup-friendly-tickets|setup-support-tickets|setup-apply-tickets|refresh-player-apply-tickets|setup-referrals|sync-referrals|backfill-referrals|reopen-unpaid-referrals)",
  );
}
