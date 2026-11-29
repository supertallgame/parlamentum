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
  author?: { id: string; username: string; bot?: boolean };
  timestamp: string;
  pinned?: boolean;
  embeds?: unknown[];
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

export async function getBotUser() {
  return discordFetch<{ id: string; username: string; discriminator: string }>(
    "/users/@me",
  );
}
