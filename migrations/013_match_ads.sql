create table if not exists ad_inquiries (
  id text primary key,
  access_token text not null unique,
  status text not null default 'open',
  contact_name text,
  sponsor_name text,
  suggested_gold int not null default 100,
  preferred_match_id text references matches(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ad_inquiries_status_idx on ad_inquiries(status);
create index if not exists ad_inquiries_token_idx on ad_inquiries(access_token);

create table if not exists ad_messages (
  id text primary key,
  inquiry_id text not null references ad_inquiries(id) on delete cascade,
  sender_kind text not null,
  sender_admin_id text references admins(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists ad_messages_inquiry_idx on ad_messages(inquiry_id, created_at);

create table if not exists match_ads (
  id text primary key,
  match_id text not null references matches(id) on delete cascade,
  inquiry_id text references ad_inquiries(id) on delete set null,
  headline text not null,
  body text not null default '',
  sponsor_name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists match_ads_match_idx on match_ads(match_id, active);
