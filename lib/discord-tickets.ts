import {
  APPLY_CATEGORY_NAME,
  APPLY_PANEL_CHANNEL_ID,
  APPLY_PANEL_CHANNEL_NAME,
  APPLY_ROLES,
  APPLY_TICKETS_CATEGORY_ID,
  APPLY_TOPIC_PREFIX,
  CUP_GUILD_ID,
  CUSTOM_IDS,
  FRIENDLY_PANEL_CHANNEL_ID,
  FRIENDLY_TICKETS_CATEGORY_ID,
  ROLE_ADMIN,
  ROLE_FOUNDER,
  ROLE_OWNER,
  ROLE_PLAYER,
  ROLE_PRESIDENT,
  STAFF_ROLE_IDS,
  SUPPORT_CATEGORY_NAME,
  SUPPORT_PANEL_CHANNEL_ID,
  SUPPORT_PANEL_CHANNEL_NAME,
  SUPPORT_TICKETS_CATEGORY_ID,
  SUPPORT_TOPIC_PREFIX,
  TEXT_CHANNELS_CATEGORY_ID,
  TICKET_CATEGORY_NAME,
  TICKET_TOPIC_PREFIX,
  type ApplyRoleId,
} from "@/lib/discord-ticket-config";
import {
  addGuildMemberRole,
  createChannelMessageFull,
  createGuildChannel,
  deleteChannel,
  editChannelMessage,
  editChannelPermissions,
  getBotUser,
  interactionEditOriginal,
  listChannelMessages,
  listGuildChannels,
  modifyChannel,
  type DiscordPermissionOverwrite,
} from "@/lib/discord";
import type { DiscordInteraction } from "@/lib/discord-interactions";
import { MessageFlags } from "@/lib/discord-interactions";

const VIEW_CHANNEL = 1 << 10;
const SEND_MESSAGES = 1 << 11;
const EMBED_LINKS = 1 << 14;
const ATTACH_FILES = 1 << 15;
const READ_MESSAGE_HISTORY = 1 << 16;
const MANAGE_CHANNELS = 1 << 4;

const MEMBER_ALLOW = String(
  VIEW_CHANNEL |
    SEND_MESSAGES |
    EMBED_LINKS |
    ATTACH_FILES |
    READ_MESSAGE_HISTORY,
);

const BOT_ALLOW = String(
  VIEW_CHANNEL |
    SEND_MESSAGES |
    EMBED_LINKS |
    ATTACH_FILES |
    READ_MESSAGE_HISTORY |
    MANAGE_CHANNELS,
);

function overwrite(
  id: string,
  type: 0 | 1,
  allow: string,
  deny: string,
): DiscordPermissionOverwrite {
  return { id, type, allow, deny };
}

function memberRoles(interaction: DiscordInteraction): string[] {
  return interaction.member?.roles || [];
}

function actor(interaction: DiscordInteraction) {
  const user = interaction.member?.user || interaction.user;
  return {
    id: user?.id || "",
    username: user?.username || "unknown",
    display:
      interaction.member?.nick ||
      user?.global_name ||
      user?.username ||
      "unknown",
  };
}

export function hasAnyRole(roles: string[], needed: readonly string[]) {
  return needed.some((id) => roles.includes(id));
}

export function isPresident(roles: string[]) {
  return roles.includes(ROLE_PRESIDENT) || isStaff(roles);
}

export function isStaff(roles: string[]) {
  return hasAnyRole(roles, STAFF_ROLE_IDS);
}

/** Presidents (and Cup staff) can accept/deny player applications. */
export function canDecidePlayerApply(roles: string[]) {
  return roles.includes(ROLE_PRESIDENT) || isStaff(roles);
}

function applyTicketControls(role: ApplyRoleId) {
  const rows: unknown[] = [
    {
      type: 1,
      components: [
        {
          type: 2,
          style: 1,
          label: "Add Member",
          custom_id: CUSTOM_IDS.applyAddMember,
        },
        {
          type: 2,
          style: 4,
          label: "Close Ticket",
          custom_id: CUSTOM_IDS.applyCloseTicket,
        },
      ],
    },
  ];

  if (role === "player") {
    rows.push({
      type: 1,
      components: [
        {
          type: 2,
          style: 3,
          label: "Accept",
          custom_id: CUSTOM_IDS.applyAcceptPlayer,
        },
        {
          type: 2,
          style: 4,
          label: "Deny",
          custom_id: CUSTOM_IDS.applyDenyPlayer,
        },
      ],
    });
  }

  return rows;
}

function parseApplyTopic(topic: string | null | undefined): {
  openerId: string;
  role: ApplyRoleId | null;
} {
  const value = topic || "";
  if (!value.startsWith(APPLY_TOPIC_PREFIX)) {
    return { openerId: "", role: null };
  }
  const rest = value.slice(APPLY_TOPIC_PREFIX.length);
  const [openerId, roleRaw] = rest.split(":");
  const role =
    roleRaw === "admin" || roleRaw === "player" || roleRaw === "president"
      ? roleRaw
      : null;
  return { openerId: openerId || "", role };
}

function slugName(username: string) {
  return username
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

function ticketChannelName(username: string) {
  return `friendly-${slugName(username) || "ticket"}`.slice(0, 100);
}

function supportChannelName(username: string) {
  return `support-${slugName(username) || "ticket"}`.slice(0, 100);
}

function applyChannelName(username: string, role: ApplyRoleId) {
  return `apply-${role}-${slugName(username) || "ticket"}`.slice(0, 100);
}

function openerIdFromTopic(topic: string | null | undefined): string {
  const value = topic || "";
  if (value.startsWith(TICKET_TOPIC_PREFIX)) {
    return value.slice(TICKET_TOPIC_PREFIX.length);
  }
  if (value.startsWith(SUPPORT_TOPIC_PREFIX)) {
    return value.slice(SUPPORT_TOPIC_PREFIX.length);
  }
  if (value.startsWith(APPLY_TOPIC_PREFIX)) {
    // apply-opener:<userId>:<role>
    const rest = value.slice(APPLY_TOPIC_PREFIX.length);
    return rest.split(":")[0] || "";
  }
  if (value.startsWith("closed:")) {
    return value.slice("closed:".length);
  }
  return "";
}

async function resolveCategoryId(
  preferredId: string,
  categoryName: string,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (preferredId) return { ok: true, id: preferredId };

  const channels = await listGuildChannels(CUP_GUILD_ID);
  if (!channels.ok) return { ok: false, error: channels.error };

  const existing = channels.data.find(
    (c) => c.type === 4 && c.name?.toLowerCase() === categoryName.toLowerCase(),
  );
  if (existing) return { ok: true, id: existing.id };

  const created = await createGuildChannel(CUP_GUILD_ID, {
    name: categoryName,
    type: 4,
  });
  if (!created.ok) return { ok: false, error: created.error };
  return { ok: true, id: created.data.id };
}

async function resolveTicketsCategoryId() {
  return resolveCategoryId(FRIENDLY_TICKETS_CATEGORY_ID, TICKET_CATEGORY_NAME);
}

async function resolveSupportCategoryId() {
  return resolveCategoryId(SUPPORT_TICKETS_CATEGORY_ID, SUPPORT_CATEGORY_NAME);
}

async function resolveApplyCategoryId() {
  return resolveCategoryId(APPLY_TICKETS_CATEGORY_ID, APPLY_CATEGORY_NAME);
}

async function resolveNamedPanelChannelId(
  preferredId: string,
  channelName: string,
  topic: string,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (preferredId) return { ok: true, id: preferredId };

  const channels = await listGuildChannels(CUP_GUILD_ID);
  if (!channels.ok) return { ok: false, error: channels.error };

  const existing = channels.data.find(
    (c) =>
      c.type === 0 &&
      c.name?.toLowerCase() === channelName &&
      (c.parent_id === TEXT_CHANNELS_CATEGORY_ID || !c.parent_id),
  );
  if (existing) return { ok: true, id: existing.id };

  const created = await createGuildChannel(CUP_GUILD_ID, {
    name: channelName,
    type: 0,
    parent_id: TEXT_CHANNELS_CATEGORY_ID,
    topic,
  });
  if (!created.ok) return { ok: false, error: created.error };
  return { ok: true, id: created.data.id };
}

async function resolveSupportPanelChannelId() {
  return resolveNamedPanelChannelId(
    SUPPORT_PANEL_CHANNEL_ID,
    SUPPORT_PANEL_CHANNEL_NAME,
    "Open a private support ticket for Cup staff (Owner / Founder / Admin).",
  );
}

async function resolveApplyPanelChannelId() {
  return resolveNamedPanelChannelId(
    APPLY_PANEL_CHANNEL_ID,
    APPLY_PANEL_CHANNEL_NAME,
    "Apply for Admin, Player, or President. Click a role button to open a private ticket.",
  );
}

function ticketOverwrites(params: {
  guildId: string;
  openerId: string;
  botId: string;
}): DiscordPermissionOverwrite[] {
  return [
    overwrite(params.guildId, 0, "0", VIEW_CHANNEL.toString()),
    overwrite(ROLE_OWNER, 0, MEMBER_ALLOW, "0"),
    overwrite(ROLE_FOUNDER, 0, MEMBER_ALLOW, "0"),
    overwrite(ROLE_ADMIN, 0, MEMBER_ALLOW, "0"),
    overwrite(params.botId, 1, BOT_ALLOW, "0"),
    overwrite(params.openerId, 1, MEMBER_ALLOW, "0"),
  ];
}

export async function setupFriendlyTicketPanel() {
  const category = await resolveTicketsCategoryId();
  if (!category.ok) return { ok: false as const, error: category.error };

  const panel = await createChannelMessageFull(FRIENDLY_PANEL_CHANNEL_ID, {
    embeds: [
      {
        title: "Friendly Match Desk",
        description:
          "Presidents can open a **private ticket** to arrange a friendly match.\n\n" +
          "• Only **President** role can open a ticket\n" +
          "• Ticket chat is private to **Owner**, **Founder**, **Admin**, and you\n" +
          "• Staff can add extra people into the ticket",
        color: 0x10b981,
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 3,
            label: "Open Ticket",
            custom_id: CUSTOM_IDS.openTicket,
            emoji: { name: "🎟️" },
          },
        ],
      },
    ],
  });

  if (!panel.ok) return { ok: false as const, error: panel.error };

  return {
    ok: true as const,
    categoryId: category.id,
    panelChannelId: FRIENDLY_PANEL_CHANNEL_ID,
    messageId: panel.data.id,
  };
}

export async function setupSupportTicketPanel() {
  const category = await resolveSupportCategoryId();
  if (!category.ok) return { ok: false as const, error: category.error };

  const panelChannel = await resolveSupportPanelChannelId();
  if (!panelChannel.ok) {
    return { ok: false as const, error: panelChannel.error };
  }

  const panel = await createChannelMessageFull(panelChannel.id, {
    embeds: [
      {
        title: "Support Desk",
        description:
          "Need help with the Cup, registration, codes, Discord roles, or anything else?\n\n" +
          "• Anyone can open a **support ticket**\n" +
          "• Ticket chat is private to **Owner**, **Founder**, **Admin**, and you\n" +
          "• Staff can add extra people if needed",
        color: 0x3b82f6,
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 1,
            label: "Open Support Ticket",
            custom_id: CUSTOM_IDS.supportOpenTicket,
            emoji: { name: "🛟" },
          },
        ],
      },
    ],
  });

  if (!panel.ok) return { ok: false as const, error: panel.error };

  return {
    ok: true as const,
    categoryId: category.id,
    panelChannelId: panelChannel.id,
    messageId: panel.data.id,
  };
}

export async function setupApplyTicketPanel() {
  const category = await resolveApplyCategoryId();
  if (!category.ok) return { ok: false as const, error: category.error };

  const panelChannel = await resolveApplyPanelChannelId();
  if (!panelChannel.ok) {
    return { ok: false as const, error: panelChannel.error };
  }

  const panel = await createChannelMessageFull(panelChannel.id, {
    embeds: [
      {
        title: "Apply Desk",
        description:
          "Want to join Cup staff or a national team?\n\n" +
          "Click the role you want to apply for:\n" +
          "• **Admin** — help run the Cup Discord / site\n" +
          "• **Player** — play for a national team\n" +
          "• **President** — lead a nation’s Cup desk\n\n" +
          "A private ticket opens for **Owner**, **Founder**, **Admin**, and you.",
        color: 0xf59e0b,
      },
    ],
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 4,
            label: "Apply Admin",
            custom_id: CUSTOM_IDS.applyAdmin,
          },
          {
            type: 2,
            style: 3,
            label: "Apply Player",
            custom_id: CUSTOM_IDS.applyPlayer,
          },
          {
            type: 2,
            style: 1,
            label: "Apply President",
            custom_id: CUSTOM_IDS.applyPresident,
          },
        ],
      },
    ],
  });

  if (!panel.ok) return { ok: false as const, error: panel.error };

  return {
    ok: true as const,
    categoryId: category.id,
    panelChannelId: panelChannel.id,
    messageId: panel.data.id,
  };
}

export async function openFriendlyTicket(
  interaction: DiscordInteraction,
): Promise<{ content: string; flags?: number }> {
  const roles = memberRoles(interaction);
  const who = actor(interaction);
  if (!who.id) {
    return {
      content: "Could not identify your Discord account.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  if (!isPresident(roles)) {
    return {
      content: "Only members with the **President** role can open a friendly-match ticket.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const guildId = interaction.guild_id || CUP_GUILD_ID;
  const channels = await listGuildChannels(guildId);
  if (!channels.ok) {
    return {
      content: `Could not list channels: ${channels.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const existing = channels.data.find((c) => {
    if (c.type !== 0) return false;
    const topic = c.topic || "";
    return topic.startsWith(`${TICKET_TOPIC_PREFIX}${who.id}`);
  });
  if (existing) {
    return {
      content: `You already have an open ticket: <#${existing.id}>`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const category = await resolveTicketsCategoryId();
  if (!category.ok) {
    return {
      content: `Could not prepare ticket category: ${category.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const bot = await getBotUser();
  if (!bot.ok) {
    return {
      content: `Bot identity failed: ${bot.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const created = await createGuildChannel(guildId, {
    name: ticketChannelName(who.username),
    type: 0,
    parent_id: category.id,
    topic: `${TICKET_TOPIC_PREFIX}${who.id}`,
    permission_overwrites: ticketOverwrites({
      guildId,
      openerId: who.id,
      botId: bot.data.id,
    }),
  });

  if (!created.ok) {
    return {
      content: `Could not create ticket: ${created.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  await createChannelMessageFull(created.data.id, {
    content:
      `Friendly match ticket for <@${who.id}>\n` +
      `Staff here: <@&${ROLE_OWNER}> · <@&${ROLE_FOUNDER}> · <@&${ROLE_ADMIN}>\n\n` +
      `Tell us which nations should play, preferred time, and anything else.`,
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 1,
            label: "Add Member",
            custom_id: CUSTOM_IDS.addMember,
          },
          {
            type: 2,
            style: 4,
            label: "Close Ticket",
            custom_id: CUSTOM_IDS.closeTicket,
          },
        ],
      },
    ],
  });

  return {
    content: `Ticket opened: <#${created.data.id}>`,
    flags: MessageFlags.EPHEMERAL,
  };
}

export async function openSupportTicket(
  interaction: DiscordInteraction,
): Promise<{ content: string; flags?: number }> {
  const who = actor(interaction);
  if (!who.id) {
    return {
      content: "Could not identify your Discord account.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const guildId = interaction.guild_id || CUP_GUILD_ID;
  const channels = await listGuildChannels(guildId);
  if (!channels.ok) {
    return {
      content: `Could not list channels: ${channels.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const existing = channels.data.find((c) => {
    if (c.type !== 0) return false;
    const topic = c.topic || "";
    return topic.startsWith(`${SUPPORT_TOPIC_PREFIX}${who.id}`);
  });
  if (existing) {
    return {
      content: `You already have an open support ticket: <#${existing.id}>`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const category = await resolveSupportCategoryId();
  if (!category.ok) {
    return {
      content: `Could not prepare support category: ${category.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const bot = await getBotUser();
  if (!bot.ok) {
    return {
      content: `Bot identity failed: ${bot.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const created = await createGuildChannel(guildId, {
    name: supportChannelName(who.username),
    type: 0,
    parent_id: category.id,
    topic: `${SUPPORT_TOPIC_PREFIX}${who.id}`,
    permission_overwrites: ticketOverwrites({
      guildId,
      openerId: who.id,
      botId: bot.data.id,
    }),
  });

  if (!created.ok) {
    return {
      content: `Could not create support ticket: ${created.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  await createChannelMessageFull(created.data.id, {
    content:
      `Support ticket for <@${who.id}>\n` +
      `Staff here: <@&${ROLE_OWNER}> · <@&${ROLE_FOUNDER}> · <@&${ROLE_ADMIN}>\n\n` +
      `Describe what you need help with. Staff will reply here.`,
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 1,
            label: "Add Member",
            custom_id: CUSTOM_IDS.supportAddMember,
          },
          {
            type: 2,
            style: 4,
            label: "Close Ticket",
            custom_id: CUSTOM_IDS.supportCloseTicket,
          },
        ],
      },
    ],
  });

  return {
    content: `Support ticket opened: <#${created.data.id}>`,
    flags: MessageFlags.EPHEMERAL,
  };
}

export async function openApplyTicket(
  interaction: DiscordInteraction,
  role: ApplyRoleId,
): Promise<{ content: string; flags?: number }> {
  const who = actor(interaction);
  if (!who.id) {
    return {
      content: "Could not identify your Discord account.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const roleMeta = APPLY_ROLES[role];
  const guildId = interaction.guild_id || CUP_GUILD_ID;
  const channels = await listGuildChannels(guildId);
  if (!channels.ok) {
    return {
      content: `Could not list channels: ${channels.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const topicPrefix = `${APPLY_TOPIC_PREFIX}${who.id}:${role}`;
  const existing = channels.data.find((c) => {
    if (c.type !== 0) return false;
    return (c.topic || "").startsWith(topicPrefix);
  });
  if (existing) {
    return {
      content: `You already have an open **${roleMeta.label}** apply ticket: <#${existing.id}>`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const category = await resolveApplyCategoryId();
  if (!category.ok) {
    return {
      content: `Could not prepare apply category: ${category.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const bot = await getBotUser();
  if (!bot.ok) {
    return {
      content: `Bot identity failed: ${bot.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const created = await createGuildChannel(guildId, {
    name: applyChannelName(who.username, role),
    type: 0,
    parent_id: category.id,
    topic: topicPrefix,
    permission_overwrites: ticketOverwrites({
      guildId,
      openerId: who.id,
      botId: bot.data.id,
    }),
  });

  if (!created.ok) {
    return {
      content: `Could not create apply ticket: ${created.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const prompts: Record<ApplyRoleId, string> = {
    admin:
      "Tell us why you want Admin, what you can help with, and your Parlamentum username.",
    player:
      "Tell us your Parlamentum username, which nation you want to play for, and your preferred position.",
    president:
      "Tell us your Parlamentum username, which nation you lead / want to lead, and that you can fill a Cup desk.",
  };

  const content =
    `**${roleMeta.label}** application from <@${who.id}>\n` +
    `Staff here: <@&${ROLE_OWNER}> · <@&${ROLE_FOUNDER}> · <@&${ROLE_ADMIN}>\n` +
    (role === "player"
      ? `Presidents added to this ticket can **Accept** (grants Player role) or **Deny** (closes ticket).\n\n`
      : `\n`) +
    prompts[role];

  await createChannelMessageFull(created.data.id, {
    content,
    components: applyTicketControls(role),
  });

  return {
    content: `${roleMeta.label} apply ticket opened: <#${created.data.id}>`,
    flags: MessageFlags.EPHEMERAL,
  };
}

/**
 * Patch open player-apply tickets in place with Accept/Deny controls.
 * Does not delete channels.
 */
export async function refreshOpenPlayerApplyTickets() {
  const channels = await listGuildChannels(CUP_GUILD_ID);
  if (!channels.ok) return { ok: false as const, error: channels.error };

  const playerTickets = channels.data.filter((c) => {
    if (c.type !== 0) return false;
    const parsed = parseApplyTopic(c.topic);
    return parsed.role === "player" && Boolean(parsed.openerId);
  });

  const updated: string[] = [];
  const failed: { id: string; error: string }[] = [];

  for (const ticket of playerTickets) {
    const parsed = parseApplyTopic(ticket.topic);
    const messages = await listChannelMessages(ticket.id, 50);
    if (!messages.ok) {
      failed.push({ id: ticket.id, error: messages.error });
      continue;
    }

    const botWelcome = [...messages.data]
      .reverse()
      .find(
        (m) =>
          Boolean(m.author?.bot) &&
          (m.content || "").includes("**Player** application"),
      );

    const content =
      `**Player** application from <@${parsed.openerId}>\n` +
      `Staff here: <@&${ROLE_OWNER}> · <@&${ROLE_FOUNDER}> · <@&${ROLE_ADMIN}>\n` +
      `Presidents added to this ticket can **Accept** (grants Player role) or **Deny** (closes ticket).\n\n` +
      `Tell us your Parlamentum username, which nation you want to play for, and your preferred position.`;

    if (botWelcome) {
      const edited = await editChannelMessage(ticket.id, botWelcome.id, {
        content,
        components: applyTicketControls("player"),
      });
      if (!edited.ok) {
        failed.push({ id: ticket.id, error: edited.error });
        continue;
      }
    } else {
      const posted = await createChannelMessageFull(ticket.id, {
        content,
        components: applyTicketControls("player"),
      });
      if (!posted.ok) {
        failed.push({ id: ticket.id, error: posted.error });
        continue;
      }
    }

    updated.push(ticket.id);
  }

  return {
    ok: true as const,
    updated,
    failed,
    count: updated.length,
  };
}

export async function acceptPlayerApplication(
  interaction: DiscordInteraction,
): Promise<{ content: string; flags?: number; deleteChannelId?: string }> {
  const roles = memberRoles(interaction);
  if (!canDecidePlayerApply(roles)) {
    return {
      content: "Only a President (or Cup staff) can accept player applications.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const channelId = interaction.channel_id;
  if (!channelId) {
    return { content: "Missing channel.", flags: MessageFlags.EPHEMERAL };
  }

  const guildId = interaction.guild_id || CUP_GUILD_ID;
  const channels = await listGuildChannels(guildId);
  const channel = channels.ok
    ? channels.data.find((c) => c.id === channelId)
    : null;
  const parsed = parseApplyTopic(channel?.topic);
  if (!parsed.openerId || parsed.role !== "player") {
    return {
      content: "This is not an open player application ticket.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const who = actor(interaction);
  const roleAdd = await addGuildMemberRole(
    guildId,
    parsed.openerId,
    ROLE_PLAYER,
  );
  if (!roleAdd.ok) {
    return {
      content: `Could not grant Player role: ${roleAdd.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  await createChannelMessageFull(channelId, {
    content:
      `✅ <@${parsed.openerId}> was **accepted** by <@${who.id}>.\n` +
      `Player role granted. Ticket will close shortly.`,
  });

  await modifyChannel(channelId, {
    name: `accepted-${channel?.name || "player"}`.slice(0, 100),
    topic: `closed:${parsed.openerId}`,
  });

  return {
    content: `Accepted <@${parsed.openerId}> — Player role granted.`,
    flags: MessageFlags.EPHEMERAL,
    deleteChannelId: channelId,
  };
}

export async function denyPlayerApplication(
  interaction: DiscordInteraction,
): Promise<{ content: string; flags?: number; deleteChannelId?: string }> {
  const roles = memberRoles(interaction);
  if (!canDecidePlayerApply(roles)) {
    return {
      content: "Only a President (or Cup staff) can deny player applications.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const channelId = interaction.channel_id;
  if (!channelId) {
    return { content: "Missing channel.", flags: MessageFlags.EPHEMERAL };
  }

  const guildId = interaction.guild_id || CUP_GUILD_ID;
  const channels = await listGuildChannels(guildId);
  const channel = channels.ok
    ? channels.data.find((c) => c.id === channelId)
    : null;
  const parsed = parseApplyTopic(channel?.topic);
  if (!parsed.openerId || parsed.role !== "player") {
    return {
      content: "This is not an open player application ticket.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const who = actor(interaction);
  await createChannelMessageFull(channelId, {
    content:
      `❌ <@${parsed.openerId}> was **denied** by <@${who.id}>.\n` +
      `No Player role granted. Ticket will close shortly.`,
  });

  await modifyChannel(channelId, {
    name: `denied-${channel?.name || "player"}`.slice(0, 100),
    topic: `closed:${parsed.openerId}`,
  });

  return {
    content: `Denied <@${parsed.openerId}>. Closing ticket.`,
    flags: MessageFlags.EPHEMERAL,
    deleteChannelId: channelId,
  };
}

export function applyRoleFromCustomId(customId: string): ApplyRoleId | null {
  if (customId === CUSTOM_IDS.applyAdmin) return "admin";
  if (customId === CUSTOM_IDS.applyPlayer) return "player";
  if (customId === CUSTOM_IDS.applyPresident) return "president";
  return null;
}

export async function beginAddMember(
  interaction: DiscordInteraction,
  selectCustomId: string = CUSTOM_IDS.addMemberSelect,
): Promise<{ content?: string; flags?: number; components?: unknown[]; ok: boolean }> {
  if (!isStaff(memberRoles(interaction))) {
    return {
      ok: false,
      content: "Only Owner / Founder / Admin can add people to tickets.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  return {
    ok: true,
    content: "Pick who to add to this ticket:",
    flags: MessageFlags.EPHEMERAL,
    components: [
      {
        type: 1,
        components: [
          {
            type: 5,
            custom_id: selectCustomId,
            placeholder: "Select a member",
            min_values: 1,
            max_values: 1,
          },
        ],
      },
    ],
  };
}

export async function addMemberToTicket(
  interaction: DiscordInteraction,
): Promise<{ content: string; flags?: number }> {
  if (!isStaff(memberRoles(interaction))) {
    return {
      content: "Only Owner / Founder / Admin can add people to tickets.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const userId = interaction.data?.values?.[0];
  const channelId = interaction.channel_id;
  if (!userId || !channelId) {
    return {
      content: "Missing member or channel.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const edited = await editChannelPermissions(channelId, userId, {
    type: 1,
    allow: MEMBER_ALLOW,
    deny: "0",
  });
  if (!edited.ok) {
    return {
      content: `Could not add member: ${edited.error}`,
      flags: MessageFlags.EPHEMERAL,
    };
  }

  await createChannelMessageFull(channelId, {
    content: `<@${userId}> was added to this ticket by <@${actor(interaction).id}>.`,
  });

  return {
    content: `Added <@${userId}> to the ticket.`,
    flags: MessageFlags.EPHEMERAL,
  };
}

export async function closeFriendlyTicket(
  interaction: DiscordInteraction,
): Promise<{ content: string; flags?: number; deleteChannelId?: string }> {
  const roles = memberRoles(interaction);
  const who = actor(interaction);
  const channelId = interaction.channel_id;
  if (!channelId) {
    return { content: "Missing channel.", flags: MessageFlags.EPHEMERAL };
  }

  const channels = await listGuildChannels(interaction.guild_id || CUP_GUILD_ID);
  const channel = channels.ok
    ? channels.data.find((c) => c.id === channelId)
    : null;
  const openerId = openerIdFromTopic(channel?.topic);

  if (!isStaff(roles)) {
    return {
      content: "Only Owner / Founder / Admin can close tickets.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  await createChannelMessageFull(channelId, {
    content: `Ticket closed by <@${who.id}>. Channel will be removed shortly.`,
  });

  await modifyChannel(channelId, {
    name: `closed-${channel?.name || "ticket"}`.slice(0, 100),
    topic: `closed:${openerId || who.id}`,
  });

  return {
    content: "Ticket closed.",
    flags: MessageFlags.EPHEMERAL,
    deleteChannelId: channelId,
  };
}

export async function removeTicketChannel(channelId: string) {
  return deleteChannel(channelId);
}

export async function finishDeferred(
  interaction: DiscordInteraction,
  body: Record<string, unknown>,
) {
  return interactionEditOriginal(
    interaction.application_id,
    interaction.token,
    body,
  );
}
