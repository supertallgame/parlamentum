/**
 * Private (lock-icon) voice channels that show member / online counts.
 *
 * Discord only shows the full lock icon (like kodari) when the channel is
 * private: @everyone cannot View Channel. Connect-denied public voice still
 * uses the speaker icon with a tiny lock badge — and people can still join.
 */
import { CUP_GUILD_ID } from "@/lib/discord-ticket-config";
import {
  createGuildChannel,
  getGuild,
  listGuildChannels,
  listGuildRoles,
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

/** Discord allows at most 100 overwrites per channel. */
const MAX_OVERWRITES = 100;

export const STATS_CATEGORY_NAME = "Server Stats";
export const MEMBERS_CHANNEL_PREFIX = "Members:";
export const ONLINE_CHANNEL_PREFIX = "Online:";

const VOICE_DENY = String(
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

/**
 * Private voice overwrites → full lock icon in the sidebar.
 * - @everyone: cannot view (makes the channel private) + cannot connect
 * - every other role: can view, cannot connect (so members still see the counts)
 */
async function privateStatsOverwrites(guildId: string) {
  const roles = await listGuildRoles(guildId);
  if (!roles.ok) return { ok: false as const, error: roles.error };

  const overwrites: DiscordPermissionOverwrite[] = [
    overwrite(
      guildId,
      0,
      "0",
      String(VIEW_CHANNEL | CONNECT | SPEAK | STREAM | USE_VAD | CREATE_INSTANT_INVITE),
    ),
  ];

  const others = roles.data
    .filter((r) => r.id !== guildId)
    .sort((a, b) => b.position - a.position);

  for (const role of others) {
    if (overwrites.length >= MAX_OVERWRITES) break;
    overwrites.push(
      overwrite(role.id, 0, String(VIEW_CHANNEL), VOICE_DENY),
    );
  }

  return { ok: true as const, overwrites };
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

  const overwritesRes = await privateStatsOverwrites(CUP_GUILD_ID);
  if (!overwritesRes.ok) {
    return { ok: false as const, error: overwritesRes.error };
  }

  let category = channels.data.find(
    (c) =>
      c.type === 4 &&
      (c.name || "").toLowerCase() === STATS_CATEGORY_NAME.toLowerCase(),
  );
  if (!category) {
    const created = await createGuildChannel(CUP_GUILD_ID, {
      name: STATS_CATEGORY_NAME,
      type: 4,
      permission_overwrites: overwritesRes.overwrites,
    });
    if (!created.ok) return { ok: false as const, error: created.error };
    category = created.data;
  } else {
    await modifyChannel(category.id, {
      permission_overwrites: overwritesRes.overwrites,
    });
  }

  return {
    ok: true as const,
    categoryId: category.id,
    overwrites: overwritesRes.overwrites,
    channels: channels.data,
  };
}

async function ensureLockedVoiceChannel(params: {
  categoryId: string;
  prefix: string;
  name: string;
  overwrites: DiscordPermissionOverwrite[];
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
      permission_overwrites: params.overwrites,
    });
    if (!patched.ok) return { ok: false as const, error: patched.error };
    return { ok: true as const, id: existing.id };
  }

  const created = await createGuildChannel(CUP_GUILD_ID, {
    name: params.name,
    type: 2,
    parent_id: params.categoryId,
    permission_overwrites: params.overwrites,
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

  // Discord error 40009: only one parent_id change per request.
  // Parent is already set in ensureLockedVoiceChannel — positions only here.
  const otherCategories = listed.data
    .filter((c) => c.type === 4 && c.id !== params.categoryId)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

  const positions: Array<{ id: string; position: number }> = [
    { id: params.categoryId, position: 0 },
    { id: params.membersChannelId, position: 0 },
    { id: params.onlineChannelId, position: 1 },
  ];

  otherCategories.forEach((c, i) => {
    positions.push({ id: c.id, position: i + 1 });
  });

  return modifyGuildChannelPositions(CUP_GUILD_ID, positions);
}

/**
 * Create/update private lock-icon voice channels:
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
    overwrites: cat.overwrites,
    channels: listed.data,
  });
  if (!membersCh.ok) return { ok: false as const, error: membersCh.error };

  const onlineCh = await ensureLockedVoiceChannel({
    categoryId: cat.categoryId,
    prefix: ONLINE_CHANNEL_PREFIX,
    name: onlineName(online),
    overwrites: cat.overwrites,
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
