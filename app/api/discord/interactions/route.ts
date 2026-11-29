import { after, NextResponse } from "next/server";
import { getInteractionVerifyKey } from "@/lib/discord";
import {
  InteractionResponseType,
  InteractionType,
  MessageFlags,
  verifyDiscordInteraction,
  type DiscordInteraction,
} from "@/lib/discord-interactions";
import { CUSTOM_IDS } from "@/lib/discord-ticket-config";
import {
  addMemberToTicket,
  beginAddMember,
  closeFriendlyTicket,
  finishDeferred,
  openFriendlyTicket,
  removeTicketChannel,
} from "@/lib/discord-tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonResponse(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

function deferEphemeral() {
  return jsonResponse({
    type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
    data: { flags: MessageFlags.EPHEMERAL },
  });
}

/**
 * Discord Interactions Endpoint — responds to ticket buttons/selects.
 * Set in Discord Developer Portal → General Information →
 * Interactions Endpoint URL:
 *   https://parlamentum-cup.vercel.app/api/discord/interactions
 *
 * No Gateway required. Discord POSTs here when users click components.
 */
export async function POST(req: Request) {
  const signature = req.headers.get("x-signature-ed25519") || "";
  const timestamp = req.headers.get("x-signature-timestamp") || "";
  const rawBody = await req.text();

  const publicKey = await getInteractionVerifyKey();
  if (!publicKey) {
    return jsonResponse({ error: "Discord verify key unavailable" }, 503);
  }

  if (!verifyDiscordInteraction(publicKey, signature, timestamp, rawBody)) {
    return jsonResponse({ error: "Invalid request signature" }, 401);
  }

  let interaction: DiscordInteraction;
  try {
    interaction = JSON.parse(rawBody) as DiscordInteraction;
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  if (interaction.type === InteractionType.PING) {
    return jsonResponse({ type: InteractionResponseType.PONG });
  }

  if (interaction.type !== InteractionType.MESSAGE_COMPONENT) {
    return jsonResponse({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: "This bot only handles ticket buttons right now.",
        flags: MessageFlags.EPHEMERAL,
      },
    });
  }

  const customId = interaction.data?.custom_id || "";

  if (customId === CUSTOM_IDS.openTicket) {
    after(async () => {
      const result = await openFriendlyTicket(interaction);
      await finishDeferred(interaction, result);
    });
    return deferEphemeral();
  }

  if (customId === CUSTOM_IDS.addMember) {
    const result = await beginAddMember(interaction);
    if (!result.ok) {
      return jsonResponse({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: {
          content: result.content,
          flags: result.flags,
        },
      });
    }
    return jsonResponse({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: result.content,
        flags: result.flags,
        components: result.components,
      },
    });
  }

  if (customId === CUSTOM_IDS.addMemberSelect) {
    after(async () => {
      const result = await addMemberToTicket(interaction);
      await finishDeferred(interaction, result);
    });
    return deferEphemeral();
  }

  if (customId === CUSTOM_IDS.closeTicket) {
    after(async () => {
      const result = await closeFriendlyTicket(interaction);
      const { deleteChannelId, ...reply } = result;
      await finishDeferred(interaction, reply);
      if (deleteChannelId) {
        await new Promise((r) => setTimeout(r, 1500));
        await removeTicketChannel(deleteChannelId);
      }
    });
    return deferEphemeral();
  }

  return jsonResponse({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      content: "Unknown ticket action.",
      flags: MessageFlags.EPHEMERAL,
    },
  });
}
