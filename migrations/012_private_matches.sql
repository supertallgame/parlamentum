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
