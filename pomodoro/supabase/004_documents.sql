-- Documents vault for Pomodoro Phase C (apply in Supabase SQL editor).
-- Project: zcfchcuoighgdsajedql
-- The PWA keeps IndexedDB + localStorage (pomodoro.documents.v1) so Documentos works before this runs.

create extension if not exists pgcrypto;

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Documento',
  body text not null default '',
  timer_id uuid null,
  scheduled_id uuid null,
  session_id uuid null,
  filename text null,
  links jsonb not null default '[]'::jsonb,
  annotations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null
);

comment on table public.documents is
  'Documentos .md do vault (Obsidian-compatible). annotations: [{ id, quote, body, createdAt, updatedAt }].';

create index if not exists documents_user_updated_idx
  on public.documents (user_id, updated_at);

create index if not exists documents_user_timer_idx
  on public.documents (user_id, timer_id);

grant select, insert, update, delete on public.documents to authenticated;
grant select, insert, update, delete on public.documents to service_role;

alter table public.documents enable row level security;

drop policy if exists documents_select_own on public.documents;
create policy documents_select_own
  on public.documents
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists documents_insert_own on public.documents;
create policy documents_insert_own
  on public.documents
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists documents_update_own on public.documents;
create policy documents_update_own
  on public.documents
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists documents_delete_own on public.documents;
create policy documents_delete_own
  on public.documents
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
