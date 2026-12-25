-- Общая база Tiyn. Каждая строка принадлежит одному пользователю,
-- а правила доступа (RLS) не дают прочитать или изменить чужие строки.
create table public.profiles (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 24),
  agreed_at  timestamptz,
  hide_sums  boolean not null default false,
  limits     jsonb not null default '{"total":0,"cats":{}}',
  rules      jsonb not null default '{}',
  statements jsonb not null default '[]',
  plans      jsonb not null default '[]',
  parties    jsonb not null default '[]',
  rates      jsonb not null default '{}',
  removed    text[] not null default '{}',
  not_plans  text[] not null default '{}',
  seen       text[] not null default '{}',
  off        text[] not null default '{}'
);

create table public.operations (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  kind       text not null check (kind in ('out', 'in')),
  title      text not null check (char_length(title) between 1 and 60),
  amount     numeric(14, 2) not null check (amount > 0),
  cat        text not null,
  source     text not null check (source in ('cash', 'kaspi', 'halyk')),
  date       date not null,
  note       text not null default '',
  excluded   boolean not null default false,
  demo       boolean not null default false,
  own        text check (own in ('own', 'loan', 'cashin', 'refund')),
  stmt       text,
  raw        text,
  orig       text,
  items      jsonb,
  url        text check (url ~ '^https?://'),
  wallet     text,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index operations_by_date on public.operations (user_id, date desc);

alter table public.profiles enable row level security;
alter table public.operations enable row level security;

create policy own_profile on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_operations on public.operations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.profiles, public.operations from anon;
grant select, insert, update, delete on public.profiles, public.operations to authenticated;
