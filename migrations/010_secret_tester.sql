do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'tester_player_id'
  ) then
    alter table matches add column tester_player_id text references players(id) on delete set null;
  end if;
end $$;
