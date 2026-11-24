do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'matches' and column_name = 'terminal_state'
  ) then
    alter table matches add column terminal_state jsonb;
  end if;
end $$;
