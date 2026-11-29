create table if not exists discord_invite_snapshots (
  code text primary key,
  uses int not null default 0,
  inviter_id text,
  updated_at timestamptz not null default now()
);

create table if not exists discord_referral_seen_members (
  user_id text primary key,
  joined_at timestamptz,
  seen_at timestamptz not null default now()
);

create table if not exists discord_referrals (
  id text primary key,
  inviter_id text not null,
  inviter_tag text not null default '',
  invitee_id text not null unique,
  invitee_tag text not null default '',
  invite_code text,
  status text not null default 'pending',
  ticket_channel_id text,
  reward_gold int not null default 20,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  claimed_by_id text
);

create index if not exists discord_referrals_inviter_idx
  on discord_referrals(inviter_id, status);
create index if not exists discord_referrals_status_idx
  on discord_referrals(status, created_at);

create table if not exists discord_referral_meta (
  key text primary key,
  value text not null
);
