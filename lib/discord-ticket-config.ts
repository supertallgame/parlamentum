/**
 * Ticket config for Official Parlamentum Worldcup.
 * Override with env when needed; defaults match the live server.
 */

export const CUP_GUILD_ID =
  process.env.DISCORD_GUILD_ID?.trim() || "1576329356001939567";

/** Parent category for public lounge channels (chat, support, etc.). */
export const TEXT_CHANNELS_CATEGORY_ID =
  process.env.DISCORD_TEXT_CHANNELS_CATEGORY_ID?.trim() ||
  "1576329357465493616";

/** Public panel channel where presidents click Open Ticket. */
export const FRIENDLY_PANEL_CHANNEL_ID =
  process.env.DISCORD_FRIENDLY_PANEL_CHANNEL_ID?.trim() ||
  "1576590017533579396";

/** Optional: set after first setup; otherwise created as "Friendly Tickets". */
export const FRIENDLY_TICKETS_CATEGORY_ID =
  process.env.DISCORD_FRIENDLY_TICKETS_CATEGORY_ID?.trim() ||
  "1576607922841059328";

/** Optional: set after first setup; otherwise created/found as #support. */
export const SUPPORT_PANEL_CHANNEL_ID =
  process.env.DISCORD_SUPPORT_PANEL_CHANNEL_ID?.trim() ||
  "1576616395574345958";

/** Optional: set after first setup; otherwise created as "Support Tickets". */
export const SUPPORT_TICKETS_CATEGORY_ID =
  process.env.DISCORD_SUPPORT_TICKETS_CATEGORY_ID?.trim() ||
  "1576616392877150320";

/** Optional: set after first setup; otherwise created/found as #apply. */
export const APPLY_PANEL_CHANNEL_ID =
  process.env.DISCORD_APPLY_PANEL_CHANNEL_ID?.trim() || "";

/** Optional: set after first setup; otherwise created as "Apply Tickets". */
export const APPLY_TICKETS_CATEGORY_ID =
  process.env.DISCORD_APPLY_TICKETS_CATEGORY_ID?.trim() || "";

export const ROLE_OWNER =
  process.env.DISCORD_ROLE_OWNER?.trim() || "1576331426088091730";
export const ROLE_FOUNDER =
  process.env.DISCORD_ROLE_FOUNDER?.trim() || "1576331497810563303";
export const ROLE_ADMIN =
  process.env.DISCORD_ROLE_ADMIN?.trim() || "1576331562327482548";
export const ROLE_PRESIDENT =
  process.env.DISCORD_ROLE_PRESIDENT?.trim() || "1576331536284913814";
export const ROLE_PLAYER =
  process.env.DISCORD_ROLE_PLAYER?.trim() || "1576333747664461875";

export const STAFF_ROLE_IDS = [ROLE_OWNER, ROLE_FOUNDER, ROLE_ADMIN] as const;

export const CUSTOM_IDS = {
  openTicket: "friendly_open_ticket",
  addMember: "friendly_add_member",
  addMemberSelect: "friendly_add_member_select",
  closeTicket: "friendly_close_ticket",
  supportOpenTicket: "support_open_ticket",
  supportAddMember: "support_add_member",
  supportAddMemberSelect: "support_add_member_select",
  supportCloseTicket: "support_close_ticket",
  applyAdmin: "apply_open_admin",
  applyPlayer: "apply_open_player",
  applyPresident: "apply_open_president",
  applyAddMember: "apply_add_member",
  applyAddMemberSelect: "apply_add_member_select",
  applyCloseTicket: "apply_close_ticket",
  applyAcceptPlayer: "apply_accept_player",
  applyDenyPlayer: "apply_deny_player",
  referralDone: "referral_done",
  referralSyncNow: "referral_sync_now",
} as const;

export const APPLY_ROLES = {
  admin: {
    id: "admin",
    label: "Admin",
    customId: CUSTOM_IDS.applyAdmin,
  },
  player: {
    id: "player",
    label: "Player",
    customId: CUSTOM_IDS.applyPlayer,
  },
  president: {
    id: "president",
    label: "President",
    customId: CUSTOM_IDS.applyPresident,
  },
} as const;

export type ApplyRoleId = keyof typeof APPLY_ROLES;

export const TICKET_CATEGORY_NAME = "Friendly Tickets";
export const TICKET_TOPIC_PREFIX = "friendly-opener:";

export const SUPPORT_CATEGORY_NAME = "Support Tickets";
export const SUPPORT_PANEL_CHANNEL_NAME = "support";
export const SUPPORT_TOPIC_PREFIX = "support-opener:";

export const APPLY_CATEGORY_NAME = "Apply Tickets";
export const APPLY_PANEL_CHANNEL_NAME = "apply";
export const APPLY_TOPIC_PREFIX = "apply-opener:";

export const REFERRAL_CATEGORY_NAME = "Referral Tickets";
export const REFERRAL_PANEL_CHANNEL_NAME = "referrals";
export const REFERRAL_TOPIC_PREFIX = "referral:";
export const REFERRAL_REWARD_GOLD = 20;

export const REFERRAL_TICKETS_CATEGORY_ID =
  process.env.DISCORD_REFERRAL_TICKETS_CATEGORY_ID?.trim() || "";
export const REFERRAL_PANEL_CHANNEL_ID =
  process.env.DISCORD_REFERRAL_PANEL_CHANNEL_ID?.trim() || "";
