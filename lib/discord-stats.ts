/**
 * Locked (Connect-denied) voice channels that show member / online counts.
 * Discord only draws the lock + “can’t join” UI for voice channels — text
 * channels can’t be joined and don’t get that locked stats-line look.
 */
import { CUP_GUILD_ID } from "@/lib/discord-ticket-config";
import {
  createGuildChannel,
  getGuild,
  listGuildChannels,
  modifyChannel,
  modifyGuildChannelPositions,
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

const LOCK_DENY = String(
  CONNECT | SPEAK | STREAM | USE_VAD | CREATE_INSTANT_INVITE,
);

function overwrite(
  id: string,
  type: 0 | 1,
  allow: string,
  deny: string,
): DiscordPermissionOverwrite {
  return { id, type, allow, deny };
}

/** Visible in the list, locked so nobody can join. */
function statsVoiceOverwrites(guildId: string): DiscordPermissionOverwrite[] {
  return [overwrite(guildId, 0, String(VIEW_CHANNEL), LOCK_DENY)];
}

function membersName(count: number) {
  return `${MEMBERS_CHANNEL_PREFIX} ${count}`;
}

function onlineName(count: number) {
  return `${ONLINE_CHANNEL_PREFIX} ${count}`;
}

function isStatsVoice(name: string | undefined, prefix: string): boolean {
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
        // Category itself: visible, but voice connect denied for @everyone
        // so children inherit a lock-friendly baseline.
        overwrite(CUP_GUILD_ID, 0, String(VIEW_CHANNEL), LOCK_DENY),
      ],
    });
    if (!created.ok) return { ok: false as const, error: created.error };
    category = created.data;
  } else {
    await modifyChannel(category.id, {
      permission_overwrites: [
        overwrite(CUP_GUILD_ID, 0, String(VIEW_CHANNEL), LOCK_DENY),
      ],
    });
  }

  return {
    ok: true as const,
    categoryId: category.id,
    channels: channels.data,
  };
}

async function ensureLockedVoiceChannel(params: {
  categoryId: string;
  prefix: string;
  name: string;
  channels: {
    id: string;
    name?: string;
    type: number;
    parent_id?: string | null;
  }[];
}) {
  const existing = params.channels.find(
    (c) => c.type === 2 && isStatsVoice(c.name, params.prefix),
  );

  if (existing) {
    const patched = await modifyChannel(existing.id, {
      name: params.name,
      parent_id: params.categoryId,
      // Full overwrite replace so Connect stays denied (shows the lock).
      permission_overwrites: statsVoiceOverwrites(CUP_GUILD_ID),
    });
    if (!patched.ok) return { ok: false as const, error: patched.error };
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

/** Force Server Stats above every other category / channel. */
async function pinStatsToTop(params: {
  categoryId: string;
  membersChannelId: string;
  onlineChannelId: string;
}) {
  const listed = await listGuildChannels(CUP_GUILD_ID);
  if (!listed.ok) return listed;

  const otherCategories = listed.data
    .filter((c) => c.type === 4 && c.id !== params.categoryId)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

  const positions: Array<{
    id: string;
    position: number;
    parent_id?: string | null;
  }> = [
    { id: params.categoryId, position: 0 },
    {
      id: params.membersChannelId,
      position: 0,
      parent_id: params.categoryId,
    },
    {
      id: params.onlineChannelId,
      position: 1,
      parent_id: params.categoryId,
    },
  ];

  otherCategories.forEach((c, i) => {
    positions.push({ id: c.id, position: i + 1 });
  });

  return modifyGuildChannelPositions(CUP_GUILD_ID, positions);
}

/**
 * Create/update locked voice channels:
 *   Members: N
 *   Online: N
 * and pin their category to the top of the sidebar.
 */
export async function refreshMemberCountChannels() {
  const guild = await getGuild(CUP_GUILD_ID);
  if (!guild.ok) return { ok: false as const, error: guild.error };

  const members = Number(guild.data.approximate_member_count || 0);
  const online = Number(guild.data.approximate_presence_count || 0);

  const cat = await ensureCategory();
  if (!cat.ok) return { ok: false as const, error: cat.error };

  const listed = await listGuildChannels(CUP_GUILD_ID);
  if (!listed.ok) return { ok: false as const, error: listed.error };

  const membersCh = await ensureLockedVoiceChannel({
    categoryId: cat.categoryId,
    prefix: MEMBERS_CHANNEL_PREFIX,
    name: membersName(members),
    channels: listed.data,
  });
  if (!membersCh.ok) return { ok: false as const, error: membersCh.error };

  const onlineCh = await ensureLockedVoiceChannel({
    categoryId: cat.categoryId,
    prefix: ONLINE_CHANNEL_PREFIX,
    name: onlineName(online),
    channels: listed.data,
  });
  if (!onlineCh.ok) return { ok: false as const, error: onlineCh.error };

  const pinned = await pinStatsToTop({
    categoryId: cat.categoryId,
    membersChannelId: membersCh.id,
    onlineChannelId: onlineCh.id,
  });
  if (!pinned.ok) return { ok: false as const, error: pinned.error };

  return {
    ok: true as const,
    members,
    online,
    membersChannelId: membersCh.id,
    onlineChannelId: onlineCh.id,
    categoryId: cat.categoryId,
  };
}
