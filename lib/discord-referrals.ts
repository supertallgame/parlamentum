import { sql } from "@/lib/db";
import {
  CUP_GUILD_ID,
  CUSTOM_IDS,
  REFERRAL_CATEGORY_NAME,
  REFERRAL_PANEL_CHANNEL_ID,
  REFERRAL_PANEL_CHANNEL_NAME,
  REFERRAL_REWARD_GOLD,
  REFERRAL_TICKETS_CATEGORY_ID,
  REFERRAL_TOPIC_PREFIX,
  ROLE_FOUNDER,
  ROLE_OWNER,
  TEXT_CHANNELS_CATEGORY_ID,
} from "@/lib/discord-ticket-config";
import {
  createChannelMessageFull,
  createGuildChannel,
  deleteChannel,
  deleteChannelMessage,
  editChannelMessage,
  getBotUser,
  listChannelMessages,
  listGuildChannels,
  listGuildInvites,
  listGuildMembers,
  modifyChannel,
  type DiscordInvite,
  type DiscordMember,
  type DiscordMessage,
  type DiscordPermissionOverwrite,
} from "@/lib/discord";
import type { DiscordInteraction } from "@/lib/discord-interactions";
import { MessageFlags } from "@/lib/discord-interactions";
import { id } from "@/lib/ids";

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

type ReferralRow = {
  id: string;
  inviter_id: string;
  inviter_tag: string;
  invitee_id: string;
  invitee_tag: string;
  invite_code: string | null;
  status: string;
  ticket_channel_id: string | null;
  reward_gold: number;
  created_at: string;
};

function overwrite(
  overwriteId: string,
  type: 0 | 1,
  allow: string,
  deny: string,
): DiscordPermissionOverwrite {
  return { id: overwriteId, type, allow, deny };
}

function displayMember(m: DiscordMember) {
  const u = m.user;
  return m.nick || u?.global_name || u?.username || u?.id || "unknown";
}

function actor(interaction: DiscordInteraction) {
  const user = interaction.member?.user || interaction.user;
  return {
    id: user?.id || "",
    roles: interaction.member?.roles || [],
  };
}

function isOwnerOrFounder(roles: string[]) {
  return roles.includes(ROLE_OWNER) || roles.includes(ROLE_FOUNDER);
}

async function getMeta(key: string): Promise<string | null> {
  const rows = await sql<{ value: string }>(
    `select value from discord_referral_meta where key = $1`,
    [key],
  );
  return rows[0]?.value ?? null;
}

async function setMeta(key: string, value: string) {
  await sql(
    `insert into discord_referral_meta (key, value) values ($1, $2)
     on conflict (key) do update set value = excluded.value`,
    [key, value],
  );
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

async function resolvePanelChannelId(): Promise<
  { ok: true; id: string } | { ok: false; error: string }
> {
  const fromMeta = await getMeta("board_channel_id");
  if (fromMeta) return { ok: true, id: fromMeta };
  if (REFERRAL_PANEL_CHANNEL_ID) {
    return { ok: true, id: REFERRAL_PANEL_CHANNEL_ID };
  }
  const channels = await listGuildChannels(CUP_GUILD_ID);
  if (!channels.ok) return { ok: false, error: channels.error };
  const existing = channels.data.find(
    (c) =>
      c.type === 0 &&
      c.name?.toLowerCase() === REFERRAL_PANEL_CHANNEL_NAME &&
      (c.parent_id === TEXT_CHANNELS_CATEGORY_ID || !c.parent_id),
  );
  if (existing) return { ok: true, id: existing.id };
  const created = await createGuildChannel(CUP_GUILD_ID, {
    name: REFERRAL_PANEL_CHANNEL_NAME,
    type: 0,
    parent_id: TEXT_CHANNELS_CATEGORY_ID,
    topic: `Invite friends. Earn ${REFERRAL_REWARD_GOLD} gold per referral after Owner/Founder marks Done.`,
  });
  if (!created.ok) return { ok: false, error: created.error };
  return { ok: true, id: created.data.id };
}

async function listAllMembers(guildId: string) {
  const all: DiscordMember[] = [];
  let after: string | undefined;
  for (let i = 0; i < 20; i++) {
    const page = await listGuildMembers(guildId, 1000, after);
    if (!page.ok) return page;
    all.push(...page.data);
    if (page.data.length < 1000) break;
    after = page.data.at(-1)?.user?.id;
    if (!after) break;
  }
  return { ok: true as const, data: all };
}

function referralOverwrites(params: {
  guildId: string;
  inviterId: string;
  botId: string;
}): DiscordPermissionOverwrite[] {
  return [
    overwrite(params.guildId, 0, "0", VIEW_CHANNEL.toString()),
    overwrite(ROLE_OWNER, 0, MEMBER_ALLOW, "0"),
    overwrite(ROLE_FOUNDER, 0, MEMBER_ALLOW, "0"),
    overwrite(params.botId, 1, BOT_ALLOW, "0"),
    overwrite(params.inviterId, 1, MEMBER_ALLOW, "0"),
  ];
}

async function buildBoardContent() {
  const rows = await sql<ReferralRow>(
    `select id, inviter_id, inviter_tag, invitee_id, invitee_tag, invite_code,
            status, ticket_channel_id, reward_gold, created_at::text as created_at
     from discord_referrals
     order by created_at desc`,
  );

  const byInviter = new Map<
    string,
    { tag: string; total: number; pending: number }
  >();
  for (const row of rows) {
    const cur = byInviter.get(row.inviter_id) || {
      tag: row.inviter_tag || row.inviter_id,
      total: 0,
      pending: 0,
    };
    cur.total += 1;
    if (row.status === "pending") cur.pending += 1;
    if (row.inviter_tag) cur.tag = row.inviter_tag;
    byInviter.set(row.inviter_id, cur);
  }

  const ranked = [...byInviter.entries()]
    .map(([inviterId, v]) => ({ inviterId, ...v }))
    .sort((a, b) => b.total - a.total || b.pending - a.pending);

  const pending = rows.filter((r) => r.status === "pending");
  const lines =
    ranked.length === 0
      ? ["No referrals tracked yet. Share a Discord invite link!"]
      : ranked.slice(0, 20).map((r, i) => {
          const name = r.tag.startsWith("<@") ? r.tag : `<@${r.inviterId}>`;
          return `${i + 1}. ${name} — **${r.total}** total · **${r.pending}** unclaimed (${r.pending * REFERRAL_REWARD_GOLD}g pending)`;
        });

  const pendingLines =
    pending.length === 0
      ? ["None — all caught up."]
      : pending.slice(0, 15).map((r) => {
          const inviter = `<@${r.inviter_id}>`;
          const invitee = `<@${r.invitee_id}>`;
          const ticket = r.ticket_channel_id
            ? ` · <#${r.ticket_channel_id}>`
            : "";
          return `• ${inviter} → ${invitee} (**${r.reward_gold}g**)${ticket}`;
        });

  return {
    embeds: [
      {
        title: "Referrals Desk",
        description:
          `Invite people to the Parlamentum Worldcup Discord.\n` +
          `When someone joins with **your invite**, you earn **${REFERRAL_REWARD_GOLD} gold**.\n\n` +
          `A private ticket opens for **Owner / Founder** + you. They click **Done** after paying.`,
        color: 0xeab308,
        fields: [
          {
            name: "Leaderboard",
            value: lines.join("\n").slice(0, 1000),
          },
          {
            name: "Unclaimed",
            value: pendingLines.join("\n").slice(0, 1000),
          },
        ],
        footer: {
          text: `Reward: ${REFERRAL_REWARD_GOLD}g each · Live invite scanning`,
        },
      },
    ],
  };
}

const BOARD_EMBED_TITLE = "Referrals Desk";

function isBoardMessage(msg: DiscordMessage, botId: string) {
  if (msg.author?.id !== botId) return false;
  return (msg.embeds || []).some(
    (e) => (e.title || "").trim().toLowerCase() === BOARD_EMBED_TITLE.toLowerCase(),
  );
}

/**
 * Prefer the oldest existing Referrals Desk post in the panel channel so a
 * fresh local DB / PC restart does not spawn a duplicate empty board.
 */
async function findExistingBoardMessageIds(channelId: string): Promise<{
  keepId: string | null;
  duplicateIds: string[];
}> {
  const bot = await getBotUser();
  if (!bot.ok) return { keepId: null, duplicateIds: [] };
  const listed = await listChannelMessages(channelId, 100);
  if (!listed.ok) return { keepId: null, duplicateIds: [] };

  const boards = listed.data
    .filter((m) => isBoardMessage(m, bot.data.id))
    .sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));

  if (!boards.length) return { keepId: null, duplicateIds: [] };
  return {
    keepId: boards[0].id,
    duplicateIds: boards.slice(1).map((m) => m.id),
  };
}

async function referralRowCount() {
  const rows = await sql<{ n: string | number }>(
    `select count(*)::int as n from discord_referrals`,
  );
  return Number(rows[0]?.n || 0);
}

export async function refreshReferralBoard() {
  const panel = await resolvePanelChannelId();
  if (!panel.ok) return { ok: false as const, error: panel.error };
  const panelId = panel.id;
  await setMeta("board_channel_id", panelId);

  const body = {
    ...(await buildBoardContent()),
    // Discord keeps old buttons unless we explicitly clear them.
    components: [],
  };

  const knownId =
    (await getMeta("board_message_id")) ||
    process.env.DISCORD_REFERRAL_BOARD_MESSAGE_ID?.trim() ||
    null;
  const localRows = await referralRowCount();
  const found = await findExistingBoardMessageIds(panelId);

  async function cleanupDuplicates(keepId: string) {
    const ids = new Set<string>(found.duplicateIds);
    if (found.keepId && found.keepId !== keepId) ids.add(found.keepId);
    for (const dup of ids) {
      if (dup === keepId) continue;
      await deleteChannelMessage(panelId, dup);
    }
  }

  // Edit a known message id when we still have DB state for it.
  if (knownId) {
    const edited = await editChannelMessage(panel.id, knownId, body);
    if (edited.ok) {
      await setMeta("board_message_id", knownId);
      await cleanupDuplicates(knownId);
      return { ok: true as const, channelId: panel.id, messageId: knownId };
    }
  }

  // Fresh PC/local DB: reclaim the oldest Discord board post instead of posting again.
  if (found.keepId) {
    await setMeta("board_message_id", found.keepId);
    // Don't blank a populated Discord board when this host's DB has no rows yet.
    if (localRows > 0) {
      const edited = await editChannelMessage(panel.id, found.keepId, body);
      if (!edited.ok) {
        return { ok: false as const, error: edited.error };
      }
    }
    await cleanupDuplicates(found.keepId);
    return {
      ok: true as const,
      channelId: panel.id,
      messageId: found.keepId,
    };
  }

  const posted = await createChannelMessageFull(panel.id, body);
  if (!posted.ok) return { ok: false as const, error: posted.error };
  await setMeta("board_message_id", posted.data.id);
  return {
    ok: true as const,
    channelId: panel.id,
    messageId: posted.data.id,
  };
}

/**
 * Credit invite uses that happened before referral tracking existed.
 * Creates pending payout tickets so Owner / Founder can pay and click Done.
 */
export async function backfillHistoricalReferrals() {
  const invitesRes = await listGuildInvites(CUP_GUILD_ID);
  if (!invitesRes.ok) return { ok: false as const, error: invitesRes.error };
  const membersRes = await listAllMembers(CUP_GUILD_ID);
  if (!membersRes.ok) return { ok: false as const, error: membersRes.error };

  const existing = await sql<{ invitee_id: string; invite_code: string | null }>(
    `select invitee_id, invite_code from discord_referrals`,
  );
  const usedInvitees = new Set(existing.map((r) => r.invitee_id));
  const usedByCode = new Map<string, number>();
  for (const row of existing) {
    if (!row.invite_code) continue;
    usedByCode.set(row.invite_code, (usedByCode.get(row.invite_code) || 0) + 1);
  }

  const pool = membersRes.data
    .filter((m) => m.user && !m.user.bot)
    .sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at)));

  let created = 0;
  const invites = [...invitesRes.data].sort(
    (a, b) => Number(b.uses || 0) - Number(a.uses || 0),
  );

  for (const inv of invites) {
    const uses = Number(inv.uses || 0);
    const inviterId = inv.inviter?.id;
    if (!inviterId || uses <= 0) continue;
    const already = usedByCode.get(inv.code) || 0;
    let need = Math.max(0, uses - already);
    if (need <= 0) continue;

    const inviterTag =
      inv.inviter?.global_name || inv.inviter?.username || inviterId;

    for (const member of pool) {
      if (need <= 0) break;
      const inviteeId = member.user!.id;
      if (inviteeId === inviterId) continue;
      if (usedInvitees.has(inviteeId)) continue;

      const referralId = id("dref");
      const inviteeTag = displayMember(member);
      await sql(
        `insert into discord_referrals
          (id, inviter_id, inviter_tag, invitee_id, invitee_tag, invite_code, status, reward_gold)
         values ($1,$2,$3,$4,$5,$6,'pending',$7)
         on conflict (invitee_id) do nothing`,
        [
          referralId,
          inviterId,
          inviterTag,
          inviteeId,
          inviteeTag,
          inv.code,
          REFERRAL_REWARD_GOLD,
        ],
      );
      usedInvitees.add(inviteeId);
      usedByCode.set(inv.code, (usedByCode.get(inv.code) || 0) + 1);
      need -= 1;
      created += 1;

      await createReferralTicket({
        id: referralId,
        inviterId,
        inviterTag,
        inviteeId,
        inviteeTag,
      });
    }
  }

  // Keep invite snapshots / seen members aligned.
  await syncDiscordReferrals({ primeOnly: true });
  await refreshReferralBoard();

  return { ok: true as const, created };
}

/**
 * Undo auto-claimed historical rows and open payout tickets.
 * Use when gold was never paid but status was marked claimed.
 */
export async function reopenUnpaidReferrals() {
  // All claimed rows — gold is only confirmed when Owner/Founder clicks Done after paying.
  const rows = await sql<ReferralRow>(
    `select id, inviter_id, inviter_tag, invitee_id, invitee_tag, invite_code,
            status, ticket_channel_id, reward_gold, created_at::text as created_at
     from discord_referrals
     where status = 'claimed'
     order by created_at asc`,
  );

  let reopened = 0;
  let tickets = 0;
  for (const row of rows) {
    await sql(
      `update discord_referrals
       set status = 'pending', claimed_at = null, claimed_by_id = null
       where id = $1`,
      [row.id],
    );
    reopened += 1;

    if (row.ticket_channel_id) {
      // Existing ticket channel may already be closed/renamed; open a fresh one.
      await sql(
        `update discord_referrals set ticket_channel_id = null where id = $1`,
        [row.id],
      );
    }

    const ticket = await createReferralTicket({
      id: row.id,
      inviterId: row.inviter_id,
      inviterTag: row.inviter_tag,
      inviteeId: row.invitee_id,
      inviteeTag: row.invitee_tag,
    });
    if (ticket.ok) tickets += 1;
  }

  // Also open tickets for any pending rows that somehow never got one.
  const pendingMissing = await sql<ReferralRow>(
    `select id, inviter_id, inviter_tag, invitee_id, invitee_tag, invite_code,
            status, ticket_channel_id, reward_gold, created_at::text as created_at
     from discord_referrals
     where status = 'pending' and ticket_channel_id is null
     order by created_at asc`,
  );
  for (const row of pendingMissing) {
    const ticket = await createReferralTicket({
      id: row.id,
      inviterId: row.inviter_id,
      inviterTag: row.inviter_tag,
      inviteeId: row.invitee_id,
      inviteeTag: row.invitee_tag,
    });
    if (ticket.ok) tickets += 1;
  }

  await refreshReferralBoard();
  return { ok: true as const, reopened, tickets };
}

async function createReferralTicket(row: {
  id: string;
  inviterId: string;
  inviterTag: string;
  inviteeId: string;
  inviteeTag: string;
}) {
  const category = await resolveCategoryId(
    (await getMeta("tickets_category_id")) || REFERRAL_TICKETS_CATEGORY_ID,
    REFERRAL_CATEGORY_NAME,
  );
  if (!category.ok) return { ok: false as const, error: category.error };
  await setMeta("tickets_category_id", category.id);

  const bot = await getBotUser();
  if (!bot.ok) return { ok: false as const, error: bot.error };

  const created = await createGuildChannel(CUP_GUILD_ID, {
    name: `ref-${row.inviterTag || row.inviterId}`.toLowerCase().replace(/[^a-z0-9-_]/g, "-").slice(0, 90),
    type: 0,
    parent_id: category.id,
    topic: `${REFERRAL_TOPIC_PREFIX}${row.id}`,
    permission_overwrites: referralOverwrites({
      guildId: CUP_GUILD_ID,
      inviterId: row.inviterId,
      botId: bot.data.id,
    }),
  });
  if (!created.ok) return { ok: false as const, error: created.error };

  await createChannelMessageFull(created.data.id, {
    content:
      `Referral claim for <@${row.inviterId}>\n` +
      `Invited: <@${row.inviteeId}> (${row.inviteeTag})\n` +
      `Reward: **${REFERRAL_REWARD_GOLD} gold**\n\n` +
      `Owner / Founder: pay **${REFERRAL_REWARD_GOLD}g** in Parlamentum, then click **Done**.`,
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 3,
            label: "Done",
            custom_id: CUSTOM_IDS.referralDone,
          },
        ],
      },
    ],
  });

  await sql(
    `update discord_referrals set ticket_channel_id = $1 where id = $2`,
    [created.data.id, row.id],
  );

  return { ok: true as const, channelId: created.data.id };
}

export async function setupReferralSystem() {
  const category = await resolveCategoryId(
    REFERRAL_TICKETS_CATEGORY_ID,
    REFERRAL_CATEGORY_NAME,
  );
  if (!category.ok) return { ok: false as const, error: category.error };
  await setMeta("tickets_category_id", category.id);

  const panel = await resolvePanelChannelId();
  if (!panel.ok) return { ok: false as const, error: panel.error };
  await setMeta("board_channel_id", panel.id);

  const board = await refreshReferralBoard();
  if (!board.ok) return { ok: false as const, error: board.error };

  const primed = await syncDiscordReferrals({ primeOnly: true });
  if (!primed.ok) return { ok: false as const, error: primed.error };

  return {
    ok: true as const,
    categoryId: category.id,
    panelChannelId: panel.id,
    messageId: board.messageId,
    primedMembers: primed.seenMembers,
    primedInvites: primed.inviteCount,
  };
}

/**
 * Detect new Discord invites via invite-use deltas + newly seen members.
 * First run (or primeOnly) only baselines; later runs create referral tickets.
 */
export async function syncDiscordReferrals(opts?: { primeOnly?: boolean }) {
  const invitesRes = await listGuildInvites(CUP_GUILD_ID);
  if (!invitesRes.ok) return { ok: false as const, error: invitesRes.error };

  const membersRes = await listAllMembers(CUP_GUILD_ID);
  if (!membersRes.ok) return { ok: false as const, error: membersRes.error };

  const humans = membersRes.data.filter((m) => m.user && !m.user.bot);
  const existingSeen = await sql<{ user_id: string }>(
    `select user_id from discord_referral_seen_members`,
  );
  const seen = new Set(existingSeen.map((r) => r.user_id));
  const isFirstSync = seen.size === 0 || Boolean(opts?.primeOnly);

  // Baseline members on first sync so old joins aren't rewarded.
  if (isFirstSync) {
    for (const m of humans) {
      const uid = m.user!.id;
      await sql(
        `insert into discord_referral_seen_members (user_id, joined_at, seen_at)
         values ($1, $2, now())
         on conflict (user_id) do nothing`,
        [uid, m.joined_at || null],
      );
      seen.add(uid);
    }
  }

  const snapshots = await sql<{ code: string; uses: number; inviter_id: string | null }>(
    `select code, uses, inviter_id from discord_invite_snapshots`,
  );
  const prev = new Map(snapshots.map((s) => [s.code, s]));
  const hasSnapshots = snapshots.length > 0;

  const created: string[] = [];
  const inviteMap = new Map<string, DiscordInvite>();
  for (const inv of invitesRes.data) inviteMap.set(inv.code, inv);

  // Update snapshots always.
  for (const inv of invitesRes.data) {
    const uses = Number(inv.uses || 0);
    const inviterId = inv.inviter?.id || null;
    await sql(
      `insert into discord_invite_snapshots (code, uses, inviter_id, updated_at)
       values ($1, $2, $3, now())
       on conflict (code) do update
         set uses = excluded.uses,
             inviter_id = excluded.inviter_id,
             updated_at = now()`,
      [inv.code, uses, inviterId],
    );
  }

  if (!hasSnapshots || opts?.primeOnly) {
    await setMeta("last_sync_at", new Date().toISOString());
    await refreshReferralBoard();
    return {
      ok: true as const,
      created: [],
      seenMembers: humans.length,
      inviteCount: invitesRes.data.length,
      primed: true,
    };
  }

  // New members since last sync.
  const newcomers = humans
    .filter((m) => m.user && !seen.has(m.user.id))
    .sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at)));

  // Mark all current humans as seen (even if unmatched).
  for (const m of humans) {
    const uid = m.user!.id;
    await sql(
      `insert into discord_referral_seen_members (user_id, joined_at, seen_at)
       values ($1, $2, now())
       on conflict (user_id) do update set seen_at = now()`,
      [uid, m.joined_at || null],
    );
  }

  type PendingUse = {
    code: string;
    inviterId: string;
    inviterTag: string;
  };
  const pendingUses: PendingUse[] = [];
  for (const inv of invitesRes.data) {
    const before = prev.get(inv.code);
    const uses = Number(inv.uses || 0);
    const prevUses = before ? Number(before.uses) : uses;
    const delta = Math.max(0, uses - prevUses);
    const inviterId = inv.inviter?.id || before?.inviter_id || "";
    if (!inviterId || delta <= 0) continue;
    const inviterTag =
      inv.inviter?.global_name || inv.inviter?.username || inviterId;
    for (let i = 0; i < delta; i++) {
      pendingUses.push({ code: inv.code, inviterId, inviterTag });
    }
  }

  // Pair invite-use increases with newest unmatched members (skip self-invites).
  const usableNewcomers = [...newcomers];
  for (const use of pendingUses) {
    const idx = usableNewcomers.findIndex(
      (m) => m.user && m.user.id !== use.inviterId,
    );
    if (idx < 0) break;
    const member = usableNewcomers.splice(idx, 1)[0];
    const inviteeId = member.user!.id;

    const already = await sql<{ id: string }>(
      `select id from discord_referrals where invitee_id = $1`,
      [inviteeId],
    );
    if (already[0]) continue;

    const referralId = id("dref");
    const inviteeTag = displayMember(member);
    await sql(
      `insert into discord_referrals
        (id, inviter_id, inviter_tag, invitee_id, invitee_tag, invite_code, status, reward_gold)
       values ($1,$2,$3,$4,$5,$6,'pending',$7)`,
      [
        referralId,
        use.inviterId,
        use.inviterTag,
        inviteeId,
        inviteeTag,
        use.code,
        REFERRAL_REWARD_GOLD,
      ],
    );

    const ticket = await createReferralTicket({
      id: referralId,
      inviterId: use.inviterId,
      inviterTag: use.inviterTag,
      inviteeId,
      inviteeTag,
    });
    if (!ticket.ok) {
      // Keep the row; staff can still see it on the board.
      created.push(referralId);
      continue;
    }
    created.push(referralId);
  }

  await setMeta("last_sync_at", new Date().toISOString());
  await refreshReferralBoard();

  return {
    ok: true as const,
    created,
    seenMembers: humans.length,
    inviteCount: invitesRes.data.length,
    primed: false,
  };
}

export async function markReferralDone(
  interaction: DiscordInteraction,
): Promise<{ content: string; flags?: number; deleteChannelId?: string }> {
  const who = actor(interaction);
  if (!isOwnerOrFounder(who.roles)) {
    return {
      content: "Only Owner / Founder can mark a referral as Done.",
      flags: MessageFlags.EPHEMERAL,
    };
  }

  const channelId = interaction.channel_id;
  if (!channelId) {
    return { content: "Missing channel.", flags: MessageFlags.EPHEMERAL };
  }

  const channels = await listGuildChannels(CUP_GUILD_ID);
  const channel = channels.ok
    ? channels.data.find((c) => c.id === channelId)
    : null;
  const topic = channel?.topic || "";
  if (!topic.startsWith(REFERRAL_TOPIC_PREFIX)) {
    return {
      content: "This is not a referral ticket.",
      flags: MessageFlags.EPHEMERAL,
    };
  }
  const referralId = topic.slice(REFERRAL_TOPIC_PREFIX.length);
  const rows = await sql<ReferralRow>(
    `select id, inviter_id, inviter_tag, invitee_id, invitee_tag, invite_code,
            status, ticket_channel_id, reward_gold, created_at::text as created_at
     from discord_referrals where id = $1`,
    [referralId],
  );
  const row = rows[0];
  if (!row) {
    return { content: "Referral record not found.", flags: MessageFlags.EPHEMERAL };
  }
  if (row.status === "claimed") {
    void (async () => {
      await new Promise((r) => setTimeout(r, 800));
      await deleteChannel(channelId).catch(() => {});
    })();
    return {
      content: "This referral was already marked Done — closing channel.",
      flags: MessageFlags.EPHEMERAL,
      deleteChannelId: channelId,
    };
  }

  await sql(
    `update discord_referrals
     set status = 'claimed', claimed_at = now(), claimed_by_id = $1
     where id = $2`,
    [who.id, referralId],
  );

  await createChannelMessageFull(channelId, {
    content:
      `✅ Marked **Done** by <@${who.id}>.\n` +
      `<@${row.inviter_id}> should have received **${row.reward_gold} gold** for inviting <@${row.invitee_id}>.`,
  });

  await modifyChannel(channelId, {
    name: `paid-${channel?.name || "referral"}`.slice(0, 100),
    topic: `referral-claimed:${referralId}`,
  });

  await refreshReferralBoard();

  // Close even if the interaction ack/after-hook fails (Discord 10062).
  void (async () => {
    await new Promise((r) => setTimeout(r, 1500));
    await deleteChannel(channelId).catch(() => {});
  })();

  return {
    content: `Referral marked Done — ${row.reward_gold}g claim closed.`,
    flags: MessageFlags.EPHEMERAL,
    deleteChannelId: channelId,
  };
}

export async function removeReferralTicketChannel(channelId: string) {
  return deleteChannel(channelId);
}
