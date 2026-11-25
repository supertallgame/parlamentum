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
