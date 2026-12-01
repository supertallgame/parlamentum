/**
 * Discord REST helpers for Cup staff tools.
 * Uses DISCORD_BOT_TOKEN (never log or return the raw token).
 */

const API = "https://discord.com/api/v10";

export function discordTokenConfigured(): boolean {
  return Boolean(process.env.DISCORD_BOT_TOKEN?.trim());
}

function authHeaders(): HeadersInit {
  const token = process.env.DISCORD_BOT_TOKEN?.trim();
  if (!token) throw new Error("DISCORD_BOT_TOKEN is not configured");
  return {
    Authorization: `Bot ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "ParlamentumCupDiscord/1.0",
  };
}

async function discordFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  try {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: { ...authHeaders(), ...(init?.headers || {}) },
      cache: "no-store",
    });
    const text = await res.text();
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: text.slice(0, 400) || res.statusText,
      };
    }
    return { ok: true, data: (text ? JSON.parse(text) : null) as T };
  } catch (e) {
    return {
      ok: false,
      status: 502,
      error: e instanceof Error ? e.message : "Discord request failed",
    };
  }
}

export async function discordProxy<T = unknown>(
  path: string,
  init?: RequestInit,
) {
  const cleanPath = path.trim();
  if (!cleanPath.startsWith("/")) {
    return {
      ok: false as const,
      status: 400,
      error: "Discord path must start with /",
    };
  }
  if (/^https?:\/\//i.test(cleanPath)) {
    return {
      ok: false as const,
      status: 400,
      error: "Use a Discord API path, not a full URL",
    };
  }
  return discordFetch<T>(cleanPath, init);
}

export type DiscordGuild = {
  id: string;
  name: string;
  icon: string | null;
  approximate_member_count?: number;
};

export type DiscordChannel = {
  id: string;
  type: number;
  name?: string;
  parent_id?: string | null;
  topic?: string | null;
  position?: number;
};

export type DiscordMessage = {
  id: string;
  content: string;
  author?: { id: string; username: string; global_name?: string | null; bot?: boolean };
  timestamp: string;
  pinned?: boolean;
  embeds?: { title?: string; description?: string; url?: string }[];
  attachments?: { id: string; filename: string; url: string; content_type?: string }[];
  sticker_items?: { id: string; name: string }[];
  type?: number;
};

export type DiscordCreatedMessage = {
  id: string;
  channel_id: string;
  content: string;
  pinned?: boolean;
  timestamp: string;
};

export type DiscordThread = {
  id: string;
  name: string;
  parent_id?: string | null;
  message_count?: number;
  member_count?: number;
  last_message_id?: string | null;
};

export type DiscordUser = {
  id: string;
  username: string;
  global_name?: string | null;
  bot?: boolean;
  discriminator?: string;
};

export type DiscordMember = {
  user?: DiscordUser;
  nick?: string | null;
  roles: string[];
  joined_at: string;
  premium_since?: string | null;
  pending?: boolean;
  communication_disabled_until?: string | null;
};

export type DiscordRole = {
  id: string;
  name: string;
  permissions: string;
  position: number;
  mentionable: boolean;
  managed: boolean;
  color: number;
};

/** Guilds this bot is in. */
export async function listBotGuilds() {
  return discordFetch<DiscordGuild[]>("/users/@me/guilds?with_counts=true");
}

export async function listGuildChannels(guildId: string) {
  return discordFetch<DiscordChannel[]>(
    `/guilds/${encodeURIComponent(guildId)}/channels`,
  );
}

export async function listChannelMessages(
  channelId: string,
  limit = 50,
) {
  const n = Math.min(Math.max(limit, 1), 100);
  return discordFetch<DiscordMessage[]>(
    `/channels/${encodeURIComponent(channelId)}/messages?limit=${n}`,
  );
}

export async function createChannelMessage(channelId: string, content: string) {
  return discordFetch<DiscordCreatedMessage>(
    `/channels/${encodeURIComponent(channelId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    },
  );
}

export async function listPinnedMessages(channelId: string) {
  return discordFetch<DiscordMessage[]>(
    `/channels/${encodeURIComponent(channelId)}/pins`,
  );
}

/** Active threads in a guild (includes forum posts). */
export async function listActiveThreads(guildId: string) {
  return discordFetch<{ threads: DiscordThread[] }>(
    `/guilds/${encodeURIComponent(guildId)}/threads/active`,
  );
}

export async function listPublicArchivedThreads(channelId: string) {
  return discordFetch<{ threads: DiscordThread[]; has_more: boolean }>(
    `/channels/${encodeURIComponent(channelId)}/threads/archived/public?limit=50`,
  );
}

export async function createForumThread(
  channelId: string,
  name: string,
  message: string,
) {
  return discordFetch<{
    id: string;
    name: string;
    parent_id?: string | null;
  }>(`/channels/${encodeURIComponent(channelId)}/threads`, {
    method: "POST",
    body: JSON.stringify({
      name,
      message: { content: message },
    }),
  });
}

export async function getBotUser() {
  return discordFetch<{ id: string; username: string; discriminator: string }>(
    "/users/@me",
  );
}

/** Full guild object (roles, approximate counts, etc.). */
export async function getGuild(guildId: string) {
  return discordFetch<{
    id: string;
    name: string;
    owner_id: string;
    description?: string | null;
    approximate_member_count?: number;
    approximate_presence_count?: number;
    roles?: DiscordRole[];
  }>(`/guilds/${encodeURIComponent(guildId)}?with_counts=true`);
}

/**
 * List guild members (needs Server Members Intent for larger guilds).
 * Discord returns at most 1000 per request; pass `after` to page.
 */
export async function listGuildMembers(
  guildId: string,
  limit = 100,
  after?: string,
) {
  const n = Math.min(Math.max(limit, 1), 1000);
  const q = new URLSearchParams({ limit: String(n) });
  if (after) q.set("after", after);
  return discordFetch<DiscordMember[]>(
    `/guilds/${encodeURIComponent(guildId)}/members?${q}`,
  );
}

export async function getGuildMember(guildId: string, userId: string) {
  return discordFetch<DiscordMember>(
    `/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}`,
  );
}

/** Search members by username/nick (needs Server Members Intent). */
export async function searchGuildMembers(
  guildId: string,
  query: string,
  limit = 25,
) {
  const n = Math.min(Math.max(limit, 1), 100);
  const q = new URLSearchParams({
    query: query.trim(),
    limit: String(n),
  });
  return discordFetch<DiscordMember[]>(
    `/guilds/${encodeURIComponent(guildId)}/members/search?${q}`,
  );
}

export async function listGuildRoles(guildId: string) {
  return discordFetch<DiscordRole[]>(
    `/guilds/${encodeURIComponent(guildId)}/roles`,
  );
}

/** Patch a guild member (e.g. `{ channel_id: null }` to disconnect from voice). */
export async function modifyGuildMember(
  guildId: string,
  userId: string,
  body: Record<string, unknown>,
) {
  return discordFetch<DiscordMember>(
    `/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}

export type DiscordInvite = {
  code: string;
  uses?: number | null;
  max_uses?: number | null;
  temporary?: boolean;
  created_at?: string;
  inviter?: DiscordUser | null;
  channel?: { id: string; name?: string } | null;
};

/** Requires Manage Guild (bot already has Administrator on Cup server). */
export async function listGuildInvites(guildId: string) {
  return discordFetch<DiscordInvite[]>(
    `/guilds/${encodeURIComponent(guildId)}/invites`,
  );
}

export function summarizeMember(m: DiscordMember) {
  const u = m.user;
  return {
    id: u?.id ?? null,
    username: u?.username ?? null,
    displayName: m.nick || u?.global_name || u?.username || null,
    bot: Boolean(u?.bot),
    nick: m.nick ?? null,
    roles: m.roles,
    joinedAt: m.joined_at,
    premiumSince: m.premium_since ?? null,
    timedOutUntil: m.communication_disabled_until ?? null,
  };
}

/** Normalize a Discord message for Cup admin responses. */
export function summarizeMessage(m: DiscordMessage) {
  const embedText = (m.embeds || [])
    .map((e) => [e.title, e.description].filter(Boolean).join("\n"))
    .filter(Boolean)
    .join("\n---\n");
  const stickers = (m.sticker_items || []).map((s) => s.name).join(", ");
  const attachments = (m.attachments || []).map((a) => a.filename).join(", ");
  return {
    id: m.id,
    content: m.content || "",
    embedText: embedText || null,
    attachments: attachments || null,
    stickers: stickers || null,
    author: m.author?.global_name || m.author?.username || null,
    username: m.author?.username || null,
    bot: Boolean(m.author?.bot),
    timestamp: m.timestamp,
    pinned: Boolean(m.pinned),
  };
}

export type DiscordPermissionOverwrite = {
  id: string;
  type: 0 | 1;
  allow: string;
  deny: string;
};

export type DiscordGuildChannel = DiscordChannel & {
  permission_overwrites?: DiscordPermissionOverwrite[];
  topic?: string | null;
};

export type DiscordApplication = {
  id: string;
  name: string;
  verify_key: string;
};

let cachedVerifyKey: string | null = null;

/** Public Ed25519 verify key for this Cup bot app (safe to ship; not a secret). */
const CUP_BOT_VERIFY_KEY =
  "00c11f329209cbf2eedbf2a6243e003ec841670ab3ebd7238a20a6d64dbc6dc5";

export async function getApplication() {
  return discordFetch<DiscordApplication>("/applications/@me");
}

export async function getInteractionVerifyKey(): Promise<string | null> {
  const fromEnv = process.env.DISCORD_PUBLIC_KEY?.trim();
  if (fromEnv) return fromEnv;
  if (cachedVerifyKey) return cachedVerifyKey;
  // Prefer the known Cup bot key so cold starts don't wait on Discord.
  cachedVerifyKey = CUP_BOT_VERIFY_KEY;
  return cachedVerifyKey;
}

export async function createGuildChannel(
  guildId: string,
  body: {
    name: string;
    type: number;
    parent_id?: string | null;
    topic?: string;
    permission_overwrites?: DiscordPermissionOverwrite[];
  },
) {
  return discordFetch<DiscordGuildChannel>(
    `/guilds/${encodeURIComponent(guildId)}/channels`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export async function modifyChannel(
  channelId: string,
  body: Record<string, unknown>,
) {
  return discordFetch<DiscordGuildChannel>(
    `/channels/${encodeURIComponent(channelId)}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}

/** Reorder channels / categories (lower position = higher in the sidebar). */
export async function modifyGuildChannelPositions(
  guildId: string,
  positions: Array<{
    id: string;
    position: number;
    parent_id?: string | null;
    lock_permissions?: boolean;
  }>,
) {
  return discordFetch<null>(
    `/guilds/${encodeURIComponent(guildId)}/channels`,
    { method: "PATCH", body: JSON.stringify(positions) },
  );
}

export async function deleteChannel(channelId: string) {
  return discordFetch<DiscordGuildChannel>(
    `/channels/${encodeURIComponent(channelId)}`,
    { method: "DELETE" },
  );
}

export async function editChannelPermissions(
  channelId: string,
  overwriteId: string,
  body: { type: 0 | 1; allow: string; deny: string },
) {
  return discordFetch<null>(
    `/channels/${encodeURIComponent(channelId)}/permissions/${encodeURIComponent(overwriteId)}`,
    { method: "PUT", body: JSON.stringify(body) },
  );
}

export async function createChannelMessageFull(
  channelId: string,
  body: Record<string, unknown>,
) {
  return discordFetch<DiscordCreatedMessage>(
    `/channels/${encodeURIComponent(channelId)}/messages`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export async function editChannelMessage(
  channelId: string,
  messageId: string,
  body: Record<string, unknown>,
) {
  return discordFetch<DiscordCreatedMessage>(
    `/channels/${encodeURIComponent(channelId)}/messages/${encodeURIComponent(messageId)}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}

export async function deleteChannelMessage(
  channelId: string,
  messageId: string,
) {
  return discordFetch<null>(
    `/channels/${encodeURIComponent(channelId)}/messages/${encodeURIComponent(messageId)}`,
    { method: "DELETE" },
  );
}

/** Assign a role to a guild member (bot needs Manage Roles / Administrator). */
export async function addGuildMemberRole(
  guildId: string,
  userId: string,
  roleId: string,
) {
  return discordFetch<null>(
    `/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(userId)}/roles/${encodeURIComponent(roleId)}`,
    { method: "PUT" },
  );
}

export async function interactionFollowup(
  applicationId: string,
  interactionToken: string,
  body: Record<string, unknown>,
) {
  return discordFetch<DiscordCreatedMessage>(
    `/webhooks/${encodeURIComponent(applicationId)}/${encodeURIComponent(interactionToken)}`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export async function interactionEditOriginal(
  applicationId: string,
  interactionToken: string,
  body: Record<string, unknown>,
) {
  return discordFetch<DiscordCreatedMessage>(
    `/webhooks/${encodeURIComponent(applicationId)}/${encodeURIComponent(interactionToken)}/messages/@original`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}
