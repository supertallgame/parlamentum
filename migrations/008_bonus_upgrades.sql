-- Paid bonus upgrades: public/player boosts, admin review + chat, 24h expiry.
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
