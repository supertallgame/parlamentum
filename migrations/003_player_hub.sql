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
