import {
  InteractionResponseType,
  InteractionType,
  MessageFlags,
  type DiscordInteraction,
} from "@/lib/discord-interactions";
import { CUSTOM_IDS } from "@/lib/discord-ticket-config";
import {
  markReferralDone,
  removeReferralTicketChannel,
  syncDiscordReferrals,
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

export type InteractionReply = {
  type: number;
  data?: {
    content?: string;
    flags?: number;
    components?: unknown[];
  };
};

export type InteractionHandleResult = {
  reply: InteractionReply;
  /** Fire-and-forget work after Discord is acknowledged. */
  after?: () => void | Promise<void>;
};

function ephemeral(content: string): InteractionReply {
  return {
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: { content, flags: MessageFlags.EPHEMERAL },
  };
}

function laterDeleteChannel(
  deleteChannelId: string | undefined,
  remover: (id: string) => Promise<unknown>,
  delayMs: number,
): (() => Promise<void>) | undefined {
  if (!deleteChannelId) return undefined;
  return async () => {
    await new Promise((r) => setTimeout(r, delayMs));
    await remover(deleteChannelId);
  };
}

/**
 * Shared ticket/referral interaction router for HTTP endpoint + PC gateway bot.
 */
export async function handleDiscordInteraction(
  interaction: DiscordInteraction,
): Promise<InteractionHandleResult> {
  if (interaction.type === InteractionType.PING) {
    return {
      reply: { type: InteractionResponseType.PONG },
      after: () => {
        void syncDiscordReferrals();
      },
    };
  }

  const afterSync = () => {
    void syncDiscordReferrals();
  };

  if (interaction.type !== InteractionType.MESSAGE_COMPONENT) {
    return {
      reply: ephemeral("This bot only handles ticket buttons right now."),
      after: afterSync,
    };
  }

  const customId = interaction.data?.custom_id || "";

  try {
    if (customId === CUSTOM_IDS.openTicket) {
      const result = await openFriendlyTicket(interaction);
      return {
        reply: {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: result,
        },
        after: afterSync,
      };
    }

    if (customId === CUSTOM_IDS.supportOpenTicket) {
      const result = await openSupportTicket(interaction);
      return {
        reply: {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: result,
        },
        after: afterSync,
      };
    }

    const applyRole = applyRoleFromCustomId(customId);
    if (applyRole) {
      const result = await openApplyTicket(interaction, applyRole);
      return {
        reply: {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: result,
        },
        after: afterSync,
      };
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
        return {
          reply: {
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              content: result.content,
              flags: result.flags,
            },
          },
          after: afterSync,
        };
      }
      return {
        reply: {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: {
            content: result.content,
            flags: result.flags,
            components: result.components,
          },
        },
        after: afterSync,
      };
    }

    if (
      customId === CUSTOM_IDS.addMemberSelect ||
      customId === CUSTOM_IDS.supportAddMemberSelect ||
      customId === CUSTOM_IDS.applyAddMemberSelect
    ) {
      const result = await addMemberToTicket(interaction);
      return {
        reply: {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: result,
        },
        after: afterSync,
      };
    }

    if (
      customId === CUSTOM_IDS.closeTicket ||
      customId === CUSTOM_IDS.supportCloseTicket ||
      customId === CUSTOM_IDS.applyCloseTicket
    ) {
      const result = await closeFriendlyTicket(interaction);
      const { deleteChannelId, ...reply } = result;
      return {
        reply: {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: reply,
        },
        after: async () => {
          afterSync();
          const del = laterDeleteChannel(
            deleteChannelId,
            removeTicketChannel,
            1200,
          );
          if (del) await del();
        },
      };
    }

    if (customId === CUSTOM_IDS.applyAcceptPlayer) {
      const result = await acceptPlayerApplication(interaction);
      const { deleteChannelId, ...reply } = result;
      return {
        reply: {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: reply,
        },
        after: async () => {
          afterSync();
          const del = laterDeleteChannel(
            deleteChannelId,
            removeTicketChannel,
            1500,
          );
          if (del) await del();
        },
      };
    }

    if (customId === CUSTOM_IDS.applyDenyPlayer) {
      const result = await denyPlayerApplication(interaction);
      const { deleteChannelId, ...reply } = result;
      return {
        reply: {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: reply,
        },
        after: async () => {
          afterSync();
          const del = laterDeleteChannel(
            deleteChannelId,
            removeTicketChannel,
            1500,
          );
          if (del) await del();
        },
      };
    }

    if (customId === CUSTOM_IDS.referralDone) {
      const result = await markReferralDone(interaction);
      const { deleteChannelId, ...reply } = result;
      return {
        reply: {
          type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
          data: reply,
        },
        after: async () => {
          afterSync();
          const del = laterDeleteChannel(
            deleteChannelId,
            removeReferralTicketChannel,
            1500,
          );
          if (del) await del();
        },
      };
    }
  } catch (e) {
    return {
      reply: ephemeral(
        e instanceof Error
          ? `Ticket action failed: ${e.message}`
          : "Ticket action failed.",
      ),
      after: afterSync,
    };
  }

  return {
    reply: ephemeral("Unknown ticket action."),
    after: afterSync,
  };
}
