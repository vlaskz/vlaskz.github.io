-- Scheduled study blocks for Pomodoro (apply in Supabase SQL editor).
-- Project: zcfchcuoighgdsajedql
-- Safe to re-run: uses IF NOT EXISTS / OR REPLACE patterns where possible.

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
  deleted_at timestamptz null
);

create index if not exists scheduled_sessions_user_starts_idx
  on public.scheduled_sessions (user_id, starts_at);

create index if not exists scheduled_sessions_user_updated_idx
  on public.scheduled_sessions (user_id, updated_at);

alter table public.scheduled_sessions enable row level security;

drop policy if exists "scheduled_sessions_select_own" on public.scheduled_sessions;
create policy "scheduled_sessions_select_own"
  on public.scheduled_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "scheduled_sessions_insert_own" on public.scheduled_sessions;
create policy "scheduled_sessions_insert_own"
  on public.scheduled_sessions for insert
  with check (auth.uid() = user_id);

drop policy if exists "scheduled_sessions_update_own" on public.scheduled_sessions;
create policy "scheduled_sessions_update_own"
  on public.scheduled_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "scheduled_sessions_delete_own" on public.scheduled_sessions;
create policy "scheduled_sessions_delete_own"
  on public.scheduled_sessions for delete
  using (auth.uid() = user_id);
