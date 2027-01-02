-- Scheduled study blocks for Pomodoro (apply in Supabase SQL editor).
-- Project: zcfchcuoighgdsajedql
-- The PWA keeps IndexedDB + localStorage copies so agenda works before this runs.

create extension if not exists pgcrypto;

create table if not exists public.scheduled_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  timer_id uuid null,
  subject text null,
  title text null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  note_id uuid null,
  links jsonb not null default '[]'::jsonb,
  status text not null default 'planned'
    check (status in ('planned', 'active', 'done', 'skipped', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null,
  constraint scheduled_sessions_ends_after_start check (ends_at > starts_at)
);

comment on table public.scheduled_sessions is
  'Blocos de estudo agendados na agenda. title é o objetivo do bloco.';
comment on column public.scheduled_sessions.title is 'Objetivo do bloco de estudo.';
comment on column public.scheduled_sessions.links is 'Lista JSON [{ title, url }].';

create index if not exists scheduled_sessions_user_starts_idx
  on public.scheduled_sessions (user_id, starts_at);

create index if not exists scheduled_sessions_user_updated_idx
  on public.scheduled_sessions (user_id, updated_at);

-- Data API: tables in public are not auto-exposed on newer projects.
grant select, insert, update, delete on public.scheduled_sessions to authenticated;
grant select, insert, update, delete on public.scheduled_sessions to service_role;

alter table public.scheduled_sessions enable row level security;

drop policy if exists "scheduled_sessions_select_own" on public.scheduled_sessions;
drop policy if exists scheduled_sessions_select_own on public.scheduled_sessions;
create policy scheduled_sessions_select_own
  on public.scheduled_sessions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "scheduled_sessions_insert_own" on public.scheduled_sessions;
drop policy if exists scheduled_sessions_insert_own on public.scheduled_sessions;
create policy scheduled_sessions_insert_own
  on public.scheduled_sessions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "scheduled_sessions_update_own" on public.scheduled_sessions;
drop policy if exists scheduled_sessions_update_own on public.scheduled_sessions;
create policy scheduled_sessions_update_own
  on public.scheduled_sessions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "scheduled_sessions_delete_own" on public.scheduled_sessions;
drop policy if exists scheduled_sessions_delete_own on public.scheduled_sessions;
create policy scheduled_sessions_delete_own
  on public.scheduled_sessions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
