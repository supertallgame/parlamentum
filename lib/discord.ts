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

export type DiscordThread = {
  id: string;
  name: string;
  parent_id?: string | null;
  message_count?: number;
  member_count?: number;
  last_message_id?: string | null;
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

export async function getBotUser() {
  return discordFetch<{ id: string; username: string; discriminator: string }>(
    "/users/@me",
  );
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
