import { NextResponse } from "next/server";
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
  markReferralDone,
  removeReferralTicketChannel,
  runReferralSyncFromInteraction,
} from "@/lib/discord-referrals";
import {
  acceptPlayerApplication,
  addMemberToTicket,
  applyRoleFromCustomId,
  beginAddMember,
  closeFriendlyTicket,
  denyPlayerApplication,
  openApplyTicket,
  openFriendlyTicket,
  openSupportTicket,
  removeTicketChannel,
} from "@/lib/discord-tickets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function jsonResponse(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

/**
 * Discord Interactions Endpoint — responds to ticket buttons/selects.
 * Interactions Endpoint URL:
 *   https://parlamentum-cup.vercel.app/api/discord/interactions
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

  try {
    if (customId === CUSTOM_IDS.openTicket) {
      const result = await openFriendlyTicket(interaction);
      return jsonResponse({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: result,
      });
    }

    if (customId === CUSTOM_IDS.supportOpenTicket) {
      const result = await openSupportTicket(interaction);
      return jsonResponse({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: result,
      });
    }

    const applyRole = applyRoleFromCustomId(customId);
    if (applyRole) {
      const result = await openApplyTicket(interaction, applyRole);
      return jsonResponse({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: result,
      });
    }

    if (
      customId === CUSTOM_IDS.addMember ||
      customId === CUSTOM_IDS.supportAddMember ||
      customId === CUSTOM_IDS.applyAddMember
    ) {
      const selectId =
        customId === CUSTOM_IDS.supportAddMember
          ? CUSTOM_IDS.supportAddMemberSelect
          : customId === CUSTOM_IDS.applyAddMember
            ? CUSTOM_IDS.applyAddMemberSelect
            : CUSTOM_IDS.addMemberSelect;
      const result = await beginAddMember(interaction, selectId);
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

    if (
      customId === CUSTOM_IDS.addMemberSelect ||
      customId === CUSTOM_IDS.supportAddMemberSelect ||
      customId === CUSTOM_IDS.applyAddMemberSelect
    ) {
      const result = await addMemberToTicket(interaction);
      return jsonResponse({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: result,
      });
    }

    if (
      customId === CUSTOM_IDS.closeTicket ||
      customId === CUSTOM_IDS.supportCloseTicket ||
      customId === CUSTOM_IDS.applyCloseTicket
    ) {
      const result = await closeFriendlyTicket(interaction);
      const { deleteChannelId, ...reply } = result;
      const response = jsonResponse({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: reply,
      });
      if (deleteChannelId) {
        void (async () => {
          await new Promise((r) => setTimeout(r, 1200));
          await removeTicketChannel(deleteChannelId);
        })();
      }
      return response;
    }

    if (customId === CUSTOM_IDS.applyAcceptPlayer) {
      const result = await acceptPlayerApplication(interaction);
      const { deleteChannelId, ...reply } = result;
      const response = jsonResponse({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: reply,
      });
      if (deleteChannelId) {
        void (async () => {
          await new Promise((r) => setTimeout(r, 1500));
          await removeTicketChannel(deleteChannelId);
        })();
      }
      return response;
    }

    if (customId === CUSTOM_IDS.applyDenyPlayer) {
      const result = await denyPlayerApplication(interaction);
      const { deleteChannelId, ...reply } = result;
      const response = jsonResponse({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: reply,
      });
      if (deleteChannelId) {
        void (async () => {
          await new Promise((r) => setTimeout(r, 1500));
          await removeTicketChannel(deleteChannelId);
        })();
      }
      return response;
    }

    if (customId === CUSTOM_IDS.referralDone) {
      const result = await markReferralDone(interaction);
      const { deleteChannelId, ...reply } = result;
      const response = jsonResponse({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: reply,
      });
      if (deleteChannelId) {
        void (async () => {
          await new Promise((r) => setTimeout(r, 1500));
          await removeReferralTicketChannel(deleteChannelId);
        })();
      }
      return response;
    }

    if (customId === CUSTOM_IDS.referralSyncNow) {
      const result = await runReferralSyncFromInteraction(interaction);
      return jsonResponse({
        type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
        data: result,
      });
    }
  } catch (e) {
    return jsonResponse({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content:
          e instanceof Error
            ? `Ticket action failed: ${e.message}`
            : "Ticket action failed.",
        flags: MessageFlags.EPHEMERAL,
      },
    });
  }

  return jsonResponse({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      content: "Unknown ticket action.",
      flags: MessageFlags.EPHEMERAL,
    },
  });
}
