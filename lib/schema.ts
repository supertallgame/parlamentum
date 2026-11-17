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
  session_token text unique,
  created_at timestamptz not null default now(),
  joined_team_at timestamptz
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
  created_at timestamptz not null default now()
);

create table if not exists match_events (
  id text primary key,
  match_id text not null references matches(id) on delete cascade,
  minute int not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists match_events_match_id_idx on match_events(match_id);
create index if not exists players_country_idx on players(country);
create index if not exists applications_status_idx on applications(status);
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
];
