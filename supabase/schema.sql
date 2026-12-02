create extension if not exists "pgcrypto";

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text not null,
  role text not null default 'Decision maker',
  stage text not null default 'New',
  source text not null default 'Manual',
  value text not null default 'TBD',
  next_action text not null default 'Research fit',
  due text not null default 'Today',
  avatar_class text not null default 'avatar-lilac',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  meta text not null,
  kind text not null check (kind in ('email', 'target', 'briefcase')),
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.leads enable row level security;
alter table public.tasks enable row level security;

create policy "Allow anonymous MVP lead access" on public.leads for all to anon using (true) with check (true);
create policy "Allow anonymous MVP task access" on public.tasks for all to anon using (true) with check (true);
