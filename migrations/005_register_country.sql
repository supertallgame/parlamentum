do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'applications' and column_name = 'country'
  ) then
    alter table applications add column country text;
  end if;
end $$;
