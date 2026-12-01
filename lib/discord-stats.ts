/**
 * Non-joinable voice channels that display member / online counts in the name
 * (same pattern most Discord servers use for “stats” lines).
 */
import { CUP_GUILD_ID } from "@/lib/discord-ticket-config";
import {
  createGuildChannel,
  editChannelPermissions,
  getGuild,
  listGuildChannels,
  modifyChannel,
  type DiscordPermissionOverwrite,
} from "@/lib/discord";

const VIEW_CHANNEL = 1 << 10;
const CONNECT = 1 << 20;
const SPEAK = 1 << 21;
const STREAM = 1 << 9;
const USE_VAD = 1 << 25;
const CREATE_INSTANT_INVITE = 1 << 0;

export const STATS_CATEGORY_NAME = "Server Stats";
export const MEMBERS_CHANNEL_PREFIX = "Members:";
export const ONLINE_CHANNEL_PREFIX = "Online:";

function overwrite(
  id: string,
  type: 0 | 1,
  allow: string,
  deny: string,
): DiscordPermissionOverwrite {
  return { id, type, allow, deny };
}

/** Visible in the list, but nobody can join (not a usable voice room). */
function statsVoiceOverwrites(guildId: string): DiscordPermissionOverwrite[] {
  const deny = String(
    CONNECT | SPEAK | STREAM | USE_VAD | CREATE_INSTANT_INVITE,
  );
  return [overwrite(guildId, 0, String(VIEW_CHANNEL), deny)];
}

function membersName(count: number) {
  return `${MEMBERS_CHANNEL_PREFIX} ${count}`;
}

function onlineName(count: number) {
  return `${ONLINE_CHANNEL_PREFIX} ${count}`;
}

function isStatsVoice(
  name: string | undefined,
  prefix: string,
): boolean {
  return (name || "").toLowerCase().startsWith(prefix.toLowerCase());
}

async function ensureCategory() {
  const channels = await listGuildChannels(CUP_GUILD_ID);
  if (!channels.ok) return { ok: false as const, error: channels.error };

  let category = channels.data.find(
    (c) =>
      c.type === 4 &&
      (c.name || "").toLowerCase() === STATS_CATEGORY_NAME.toLowerCase(),
  );
  if (!category) {
    const created = await createGuildChannel(CUP_GUILD_ID, {
      name: STATS_CATEGORY_NAME,
      type: 4,
      permission_overwrites: [
        overwrite(CUP_GUILD_ID, 0, String(VIEW_CHANNEL), "0"),
      ],
    });
    if (!created.ok) return { ok: false as const, error: created.error };
    category = created.data;
    // Put stats category near the top.
    await modifyChannel(category.id, { position: 0 });
  }

  return {
    ok: true as const,
    categoryId: category.id,
    channels: channels.data,
  };
}

async function ensureVoiceChannel(params: {
  categoryId: string;
  prefix: string;
  name: string;
  existingId?: string;
  channels: { id: string; name?: string; type: number; parent_id?: string | null }[];
}) {
  const existing =
    (params.existingId &&
      params.channels.find((c) => c.id === params.existingId)) ||
    params.channels.find(
      (c) => c.type === 2 && isStatsVoice(c.name, params.prefix),
    );

  if (existing) {
    await modifyChannel(existing.id, {
      name: params.name,
      parent_id: params.categoryId,
    });
    await editChannelPermissions(existing.id, CUP_GUILD_ID, {
      type: 0,
      allow: String(VIEW_CHANNEL),
      deny: String(
        CONNECT | SPEAK | STREAM | USE_VAD | CREATE_INSTANT_INVITE,
      ),
    });
    return { ok: true as const, id: existing.id };
  }

  const created = await createGuildChannel(CUP_GUILD_ID, {
    name: params.name,
    type: 2,
    parent_id: params.categoryId,
    permission_overwrites: statsVoiceOverwrites(CUP_GUILD_ID),
  });
  if (!created.ok) return { ok: false as const, error: created.error };
  return { ok: true as const, id: created.data.id };
}

/**
 * Create/update non-joinable voice channels:
 *   Members: N
 *   Online: N
 */
export async function refreshMemberCountChannels() {
  const guild = await getGuild(CUP_GUILD_ID);
  if (!guild.ok) return { ok: false as const, error: guild.error };

  const members = Number(guild.data.approximate_member_count || 0);
  const online = Number(guild.data.approximate_presence_count || 0);

  const cat = await ensureCategory();
  if (!cat.ok) return { ok: false as const, error: cat.error };

  // Re-list after possible category create.
  const listed = await listGuildChannels(CUP_GUILD_ID);
  if (!listed.ok) return { ok: false as const, error: listed.error };

  const membersCh = await ensureVoiceChannel({
    categoryId: cat.categoryId,
    prefix: MEMBERS_CHANNEL_PREFIX,
    name: membersName(members),
    channels: listed.data,
  });
  if (!membersCh.ok) return { ok: false as const, error: membersCh.error };

  const onlineCh = await ensureVoiceChannel({
    categoryId: cat.categoryId,
    prefix: ONLINE_CHANNEL_PREFIX,
    name: onlineName(online),
    channels: listed.data,
  });
  if (!onlineCh.ok) return { ok: false as const, error: onlineCh.error };

  return {
    ok: true as const,
    members,
    online,
    membersChannelId: membersCh.id,
    onlineChannelId: onlineCh.id,
    categoryId: cat.categoryId,
  };
}
