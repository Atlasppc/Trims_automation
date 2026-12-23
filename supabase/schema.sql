create extension if not exists "pgcrypto";

create table if not exists public.source_snapshots (
  id uuid primary key default gen_random_uuid(),
  role text not null unique check (role in ('factory_plan', 'meeting', 'trims')),
  source_kind text not null,
  location text not null,
  last_synced timestamptz,
  last_error text,
  document jsonb,
  updated_at timestamptz not null default now()
);

alter table public.source_snapshots enable row level security;
