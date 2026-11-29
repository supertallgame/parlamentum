/** Inlined so serverless bundles always have DDL (filesystem migrations may be missing). */
export const INIT_SQL = `
create table if not exists admins (
  id text primary key,
  username text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists admin_sessions (
  token text primary key,
  admin_id text not null references admins(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists applications (
  id text primary key,
  username text not null unique,
  country text,
  status text not null default 'pending',
  invite_code text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table if not exists players (
  id text primary key,
  username text not null unique,
  invite_code text not null unique,
  country text,
  color text not null default '#10b981',
  session_token text unique,
  created_at timestamptz not null default now(),
  joined_team_at timestamptz,
  stat_pace int not null default 70,
  stat_shooting int not null default 70,
  stat_passing int not null default 70,
  stat_dribbling int not null default 70,
  stat_defending int not null default 70,
  stat_physical int not null default 70,
  overall int not null default 70
);

create table if not exists matches (
  id text primary key,
  home_country text not null,
  away_country text not null,
  status text not null default 'scheduled',
  home_score int not null default 0,
  away_score int not null default 0,
  minute int not null default 0,
  started_at timestamptz,
  ended_at timestamptz,
  terminal_state jsonb,
  created_at timestamptz not null default now(),
  is_secret boolean not null default false,
  invite_token text unique,
  tester_player_id text references players(id) on delete set null,
  is_private boolean not null default false,
  private_code text unique,
  home_admin_id text references admins(id) on delete set null,
  away_player_id text references players(id) on delete set null,
  home_ready boolean not null default false,
  away_ready boolean not null default false
);

create table if not exists match_events (
  id text primary key,
  match_id text not null references matches(id) on delete cascade,
  minute int not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists chat_messages (
  id text primary key,
  player_id text not null references players(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists presidents (
  id text primary key,
  username text not null unique,
  country text not null unique,
  access_code text not null unique,
  session_token text unique,
  created_at timestamptz not null default now()
);

create table if not exists team_members (
  id text primary key,
  country text not null,
  display_name text not null,
  slot_kind text not null,
  position text,
  created_at timestamptz not null default now()
);

create index if not exists match_events_match_id_idx on match_events(match_id);
create index if not exists players_country_idx on players(country);
create index if not exists applications_status_idx on applications(status);
create index if not exists chat_messages_created_idx on chat_messages(created_at);
create index if not exists presidents_code_idx on presidents(access_code);
create index if not exists team_members_country_idx on team_members(country);
`;

/** Ordered migrations applied once each via schema_migrations. */
export const MIGRATIONS: { name: string; sql: string }[] = [
  { name: "001_init.sql", sql: INIT_SQL },
  {
    name: "002_clear_players.sql",
    sql: `
delete from players;
delete from applications;
`,
  },
  {
    name: "003_player_hub.sql",
    sql: `
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'color'
  ) then
    alter table players add column color text default '#10b981';
  end if;
end $$;
update players set color = '#10b981' where color is null;

create table if not exists chat_messages (
  id text primary key,
  player_id text not null references players(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_created_idx on chat_messages(created_at);
`,
  },
  {
    name: "004_terminal_match.sql",
    sql: `
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'terminal_state'
  ) then
    alter table matches add column terminal_state jsonb;
  end if;
end $$;
`,
  },
  {
    name: "005_register_country.sql",
    sql: `
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'applications' and column_name = 'country'
  ) then
    alter table applications add column country text;
  end if;
end $$;
`,
  },
  {
    name: "006_presidents.sql",
    sql: `
create table if not exists presidents (
  id text primary key,
  username text not null unique,
  country text not null unique,
  access_code text not null unique,
  session_token text unique,
  created_at timestamptz not null default now()
);

create table if not exists team_members (
  id text primary key,
  country text not null,
  display_name text not null,
  slot_kind text not null,
  position text,
  created_at timestamptz not null default now()
);

create index if not exists presidents_code_idx on presidents(access_code);
create index if not exists team_members_country_idx on team_members(country);
`,
  },
  {
    name: "007_player_stats.sql",
    sql: `
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_pace'
  ) then
    alter table players add column stat_pace int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_shooting'
  ) then
    alter table players add column stat_shooting int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_passing'
  ) then
    alter table players add column stat_passing int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_dribbling'
  ) then
    alter table players add column stat_dribbling int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_defending'
  ) then
    alter table players add column stat_defending int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_physical'
  ) then
    alter table players add column stat_physical int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'overall'
  ) then
    alter table players add column overall int not null default 70;
  end if;
end $$;

update players set
  stat_pace = coalesce(stat_pace, 70),
  stat_shooting = coalesce(stat_shooting, 70),
  stat_passing = coalesce(stat_passing, 70),
  stat_dribbling = coalesce(stat_dribbling, 70),
  stat_defending = coalesce(stat_defending, 70),
  stat_physical = coalesce(stat_physical, 70),
  overall = coalesce(
    overall,
    round((
      coalesce(stat_pace, 70) + coalesce(stat_shooting, 70) + coalesce(stat_passing, 70)
      + coalesce(stat_dribbling, 70) + coalesce(stat_defending, 70) + coalesce(stat_physical, 70)
    ) / 6.0)
  );
`,
  },
  {
    name: "008_bonus_upgrades.sql",
    sql: `
create table if not exists bonus_requests (
  id text primary key,
  target_player_id text not null references players(id) on delete cascade,
  payer_player_id text not null references players(id) on delete cascade,
  stat_key text not null,
  gold_amount int not null default 25,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  decided_at timestamptz,
  decided_by_admin_id text references admins(id) on delete set null
);

create index if not exists bonus_requests_target_idx on bonus_requests(target_player_id);
create index if not exists bonus_requests_status_idx on bonus_requests(status);
create index if not exists bonus_requests_payer_idx on bonus_requests(payer_player_id);

create table if not exists bonus_messages (
  id text primary key,
  request_id text not null references bonus_requests(id) on delete cascade,
  sender_kind text not null,
  sender_player_id text references players(id) on delete set null,
  sender_admin_id text references admins(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists bonus_messages_request_idx on bonus_messages(request_id, created_at);
`,
  },
  {
    name: "009_secret_matches.sql",
    sql: `
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'is_secret'
  ) then
    alter table matches add column is_secret boolean not null default false;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'invite_token'
  ) then
    alter table matches add column invite_token text unique;
  end if;
end $$;

create index if not exists matches_invite_token_idx on matches(invite_token);
create index if not exists matches_secret_idx on matches(is_secret);
`,
  },
  {
    name: "010_secret_tester.sql",
    sql: `
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'tester_player_id'
  ) then
    alter table matches add column tester_player_id text references players(id) on delete set null;
  end if;
end $$;
`,
  },
  {
    name: "011_match_chat.sql",
    sql: `
create table if not exists match_chat_messages (
  id text primary key,
  match_id text not null references matches(id) on delete cascade,
  body text not null,
  sender_kind text not null,
  sender_player_id text references players(id) on delete set null,
  sender_president_id text references presidents(id) on delete set null,
  display_name text not null,
  country text,
  created_at timestamptz not null default now()
);

create index if not exists match_chat_match_idx on match_chat_messages(match_id, created_at);
`,
  },
  {
    name: "012_private_matches.sql",
    sql: `
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'is_private'
  ) then
    alter table matches add column is_private boolean not null default false;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'private_code'
  ) then
    alter table matches add column private_code text unique;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'home_admin_id'
  ) then
    alter table matches add column home_admin_id text references admins(id) on delete set null;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'away_player_id'
  ) then
    alter table matches add column away_player_id text references players(id) on delete set null;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'home_ready'
  ) then
    alter table matches add column home_ready boolean not null default false;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'away_ready'
  ) then
    alter table matches add column away_ready boolean not null default false;
  end if;
end $$;

create index if not exists matches_private_code_idx on matches(private_code);
create index if not exists matches_private_idx on matches(is_private);
`,
  },
  {
    name: "013_match_ads.sql",
    sql: `
create table if not exists ad_inquiries (
  id text primary key,
  access_token text not null unique,
  status text not null default 'open',
  contact_name text,
  sponsor_name text,
  suggested_gold int not null default 100,
  preferred_match_id text references matches(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ad_inquiries_status_idx on ad_inquiries(status);
create index if not exists ad_inquiries_token_idx on ad_inquiries(access_token);

create table if not exists ad_messages (
  id text primary key,
  inquiry_id text not null references ad_inquiries(id) on delete cascade,
  sender_kind text not null,
  sender_admin_id text references admins(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists ad_messages_inquiry_idx on ad_messages(inquiry_id, created_at);

create table if not exists match_ads (
  id text primary key,
  match_id text not null references matches(id) on delete cascade,
  inquiry_id text references ad_inquiries(id) on delete set null,
  headline text not null,
  body text not null default '',
  sponsor_name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists match_ads_match_idx on match_ads(match_id, active);
`,
  },
  {
    name: "014_hidden_chat.sql",
    sql: `
create table if not exists hidden_chat_sessions (
  id text primary key,
  room text not null,
  role text not null,
  access_token text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists hidden_chat_sessions_token_idx
  on hidden_chat_sessions(access_token);
create index if not exists hidden_chat_sessions_room_idx
  on hidden_chat_sessions(room);

create table if not exists hidden_chat_media (
  id text primary key,
  room text not null,
  mime_type text not null,
  filename text not null default '',
  size_bytes int not null,
  data_base64 text not null,
  created_at timestamptz not null default now()
);

create index if not exists hidden_chat_media_room_idx on hidden_chat_media(room);

create table if not exists hidden_chat_messages (
  id text primary key,
  room text not null,
  sender_role text not null,
  body text not null default '',
  media_id text references hidden_chat_media(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists hidden_chat_messages_room_idx
  on hidden_chat_messages(room, created_at);
`,
  },
  {
    name: "015_discord_referrals.sql",
    sql: `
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
`,
  },
];
