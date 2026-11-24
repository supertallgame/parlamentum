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
