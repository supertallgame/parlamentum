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
