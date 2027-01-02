-- Study cycles for StudyOnSteroids. Additive: existing tables stay.
-- Project: zcfchcuoighgdsajedql
-- Local-first: IndexedDB store studyCycles works before this runs.

create table if not exists public.study_cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid not null references public.study_plans (id) on delete cascade,
  cursor integer not null default 0,
  lap integer not null default 1,
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null
);

create index if not exists study_cycles_user_plan_idx
  on public.study_cycles (user_id, plan_id, updated_at);

grant select, insert, update, delete on public.study_cycles to authenticated;
grant select, insert, update, delete on public.study_cycles to service_role;

alter table public.study_cycles enable row level security;

drop policy if exists study_cycles_select_own on public.study_cycles;
create policy study_cycles_select_own on public.study_cycles
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists study_cycles_insert_own on public.study_cycles;
create policy study_cycles_insert_own on public.study_cycles
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists study_cycles_update_own on public.study_cycles;
create policy study_cycles_update_own on public.study_cycles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists study_cycles_delete_own on public.study_cycles;
create policy study_cycles_delete_own on public.study_cycles
  for delete to authenticated using ((select auth.uid()) = user_id);
