-- Player attributes (default 70) + stored overall for admin/president views.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_pace'
  ) then
    alter table players add column stat_pace int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_shooting'
  ) then
    alter table players add column stat_shooting int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_passing'
  ) then
    alter table players add column stat_passing int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_dribbling'
  ) then
    alter table players add column stat_dribbling int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_defending'
  ) then
    alter table players add column stat_defending int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'stat_physical'
  ) then
    alter table players add column stat_physical int not null default 70;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'players' and column_name = 'overall'
  ) then
    alter table players add column overall int not null default 70;
  end if;
end $$;

update players set
  stat_pace = coalesce(stat_pace, 70),
  stat_shooting = coalesce(stat_shooting, 70),
  stat_passing = coalesce(stat_passing, 70),
  stat_dribbling = coalesce(stat_dribbling, 70),
  stat_defending = coalesce(stat_defending, 70),
  stat_physical = coalesce(stat_physical, 70),
  overall = coalesce(
    overall,
    round((
      coalesce(stat_pace, 70) + coalesce(stat_shooting, 70) + coalesce(stat_passing, 70)
      + coalesce(stat_dribbling, 70) + coalesce(stat_defending, 70) + coalesce(stat_physical, 70)
    ) / 6.0)
  );
