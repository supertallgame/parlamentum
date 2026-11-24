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
