/**
 * Parlamentum Cup Discord bot — run on your PC (Gateway).
 *
 * No public URL needed. Discord delivers ticket button clicks over the Gateway
 * while this process stays online.
 *
 * Setup:
 *   1. Put DISCORD_BOT_TOKEN in .env.local
 *   2. Discord Developer Portal → Interactions Endpoint URL → CLEAR IT and Save
 *      (If Vercel is still listed, clicks go there and fail.)
 *   3. npm run bot:pc
 *
 * Keep this terminal open (or pm2 / a Windows service) while you want the bot online.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  type Interaction,
} from "discord.js";
import { interactionEditOriginal } from "../lib/discord";
import { handleDiscordInteraction } from "../lib/discord-interaction-handler";
import { syncDiscordReferrals } from "../lib/discord-referrals";
import {
  refreshMemberCountChannels,
} from "../lib/discord-stats";
import { CUP_GUILD_ID } from "../lib/discord-ticket-config";
import {
  InteractionResponseType,
  MessageFlags,
  type DiscordInteraction,
} from "../lib/discord-interactions";

function loadEnvFile(path: string) {
  if (!existsSync(path)) return;
  const text = readFileSync(path, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

loadEnvFile(resolve(process.cwd(), ".env.local"));
loadEnvFile(resolve(process.cwd(), ".env"));

const token = process.env.DISCORD_BOT_TOKEN?.trim();
if (!token) {
  console.error(
    "Missing DISCORD_BOT_TOKEN. Add it to .env.local, then re-run: npm run bot:pc",
  );
  process.exit(1);
}

const API = "https://discord.com/api/v10";
const REFERRAL_SYNC_MS = 5 * 60 * 1000;
/** Channel renames are rate-limited; keep this modest. */
const STATS_SYNC_MS = 10 * 60 * 1000;

async function interactionCallback(
  interactionId: string,
  interactionToken: string,
  body: unknown,
) {
  const res = await fetch(
    `${API}/interactions/${interactionId}/${interactionToken}/callback`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bot ${token}`,
        "User-Agent": "ParlamentumCupDiscordPC/1.0",
      },
      body: JSON.stringify(body),
    },
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`callback ${res.status}: ${text.slice(0, 300)}`);
  }
}

function memberRoles(interaction: Interaction): string[] {
  const member = interaction.member;
  if (!member) return [];
  const roles = member.roles;
  if (Array.isArray(roles)) return [...roles];
  if (roles && "cache" in roles) {
    return Array.from(roles.cache.keys());
  }
  return [];
}

function toPayload(interaction: Interaction): DiscordInteraction {
  const member = interaction.member
    ? {
        roles: memberRoles(interaction),
        nick:
          "nickname" in interaction.member
            ? interaction.member.nickname
            : null,
        user: interaction.user
          ? {
              id: interaction.user.id,
              username: interaction.user.username,
              global_name: interaction.user.globalName ?? null,
            }
          : undefined,
      }
    : undefined;

  let data: DiscordInteraction["data"];
  if (interaction.isMessageComponent()) {
    data = {
      custom_id: interaction.customId,
      component_type: interaction.componentType,
      values: interaction.isAnySelectMenu()
        ? Array.from(interaction.values)
        : undefined,
    };
  }

  return {
    id: interaction.id,
    application_id: interaction.applicationId,
    type: interaction.type,
    token: interaction.token,
    guild_id: interaction.guildId || undefined,
    channel_id: interaction.channelId || undefined,
    data,
    member,
    user: interaction.user
      ? {
          id: interaction.user.id,
          username: interaction.user.username,
          global_name: interaction.user.globalName ?? null,
        }
      : undefined,
    message:
      interaction.isMessageComponent() && interaction.message
        ? {
            id: interaction.message.id,
            channel_id:
              interaction.message.channelId || interaction.channelId || "",
          }
        : undefined,
  };
}

async function syncReferralsSafe() {
  try {
    const res = await syncDiscordReferrals();
    if (res.ok) {
      console.log(
        `referral sync: created=${res.created} invites=${res.inviteCount}`,
      );
    } else {
      console.warn("referral sync:", res.error);
    }
  } catch (e) {
    console.warn(
      "referral sync failed:",
      e instanceof Error ? e.message : e,
    );
  }
}

/** Stats channel ids last created/updated — used to eject joiners. */
let statsVoiceChannelIds = new Set<string>();

async function ejectStatsOccupants(client: Client) {
  for (const id of statsVoiceChannelIds) {
    try {
      const ch = await client.channels.fetch(id);
      if (!ch || !ch.isVoiceBased()) continue;
      for (const [, member] of ch.members) {
        await member.voice.disconnect("Server stats channel — not joinable").catch(() => {});
      }
    } catch {
      /* ignore missing channel / missing perms */
    }
  }
}

async function syncStatsSafe(client: Client) {
  try {
    const res = await refreshMemberCountChannels();
    if (res.ok) {
      statsVoiceChannelIds = new Set([
        res.membersChannelId,
        res.onlineChannelId,
      ]);
      console.log(
        `stats channels: Members: ${res.members} · Online: ${res.online}`,
      );
      await ejectStatsOccupants(client);
    } else {
      console.warn("stats channels:", res.error);
    }
  } catch (e) {
    console.warn(
      "stats channels failed:",
      e instanceof Error ? e.message : e,
    );
  }
}

async function main() {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildVoiceStates,
    ],
    partials: [Partials.Channel],
  });

  client.once(Events.ClientReady, (c) => {
    console.log(`Cup Discord bot online as ${c.user.tag}`);
    console.log(
      "Reminder: clear Interactions Endpoint URL in Discord Developer Portal if Vercel still owns it.",
    );
    void syncReferralsSafe();
    void syncStatsSafe(client);
    setInterval(() => {
      void syncReferralsSafe();
    }, REFERRAL_SYNC_MS);
    setInterval(() => {
      void syncStatsSafe(client);
    }, STATS_SYNC_MS);
  });

  // Immediately kick anyone who joins a stats “count” channel.
  client.on(Events.VoiceStateUpdate, (oldState, newState) => {
    const joinedId = newState.channelId;
    if (!joinedId || !statsVoiceChannelIds.has(joinedId)) return;
    if (newState.guild.id !== CUP_GUILD_ID) return;
    const member = newState.member;
    if (!member) return;
    void member.voice
      .disconnect("Server stats channel — not joinable")
      .catch(() => {});
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    // Discord requires an ack within ~3s. Defer first, then do ticket work.
    let deferred = false;
    try {
      await interactionCallback(interaction.id, interaction.token, {
        type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
        data: { flags: MessageFlags.EPHEMERAL },
      });
      deferred = true;

      const payload = toPayload(interaction);
      const handled = await handleDiscordInteraction(payload);
      const data = handled.reply.data || {
        content: "Done.",
        flags: MessageFlags.EPHEMERAL,
      };
      const edited = await interactionEditOriginal(
        interaction.applicationId,
        interaction.token,
        data,
      );
      if (!edited.ok) {
        console.warn("interaction edit:", edited.error);
      }
      if (handled.after) {
        void Promise.resolve(handled.after()).catch((err) => {
          console.error(
            "after-hook failed:",
            err instanceof Error ? err.message : err,
          );
        });
      }
    } catch (err) {
      console.error(
        "interaction failed:",
        err instanceof Error ? err.message : err,
      );
      try {
        if (deferred) {
          await interactionEditOriginal(
            interaction.applicationId,
            interaction.token,
            {
              content: "Bot error handling that button. Try again.",
              flags: MessageFlags.EPHEMERAL,
            },
          );
        } else if (
          interaction.isRepliable() &&
          !interaction.replied &&
          !interaction.deferred
        ) {
          await interactionCallback(interaction.id, interaction.token, {
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: "Bot error handling that button. Try again.",
              flags: MessageFlags.EPHEMERAL,
            },
          });
        }
      } catch {
        /* ignore */
      }
    }
  });

  client.on("error", (err) => {
    console.error("discord client error:", err.message);
  });

  await client.login(token);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
