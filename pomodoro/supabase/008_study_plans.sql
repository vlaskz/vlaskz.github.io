-- Verticalized syllabus for StudyOnSteroids. Additive: existing tables stay.
-- Project: zcfchcuoighgdsajedql
-- Local-first: IndexedDB stores studyPlans and studyTopics work before this runs.

alter table public.sessions add column if not exists topic_id uuid null;
alter table public.notes add column if not exists topic_id uuid null;
alter table public.documents add column if not exists topic_id uuid null;

create table if not exists public.study_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Plano',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null
);

create table if not exists public.study_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid not null references public.study_plans (id) on delete cascade,
  parent_id uuid null references public.study_topics (id) on delete cascade,
  title text not null default 'Tópico',
  status text not null default 'unseen',
  level integer not null default 0,
  sort_order integer not null default 0,
  timer_id uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null
);

create index if not exists study_plans_user_updated_idx
  on public.study_plans (user_id, updated_at);

create index if not exists study_topics_user_plan_idx
  on public.study_topics (user_id, plan_id, sort_order);

create index if not exists sessions_user_topic_idx
  on public.sessions (user_id, topic_id);

grant select, insert, update, delete on public.study_plans to authenticated;
grant select, insert, update, delete on public.study_topics to authenticated;
grant select, insert, update, delete on public.study_plans to service_role;
grant select, insert, update, delete on public.study_topics to service_role;

alter table public.study_plans enable row level security;
alter table public.study_topics enable row level security;

drop policy if exists study_plans_select_own on public.study_plans;
create policy study_plans_select_own on public.study_plans
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists study_plans_insert_own on public.study_plans;
create policy study_plans_insert_own on public.study_plans
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists study_plans_update_own on public.study_plans;
create policy study_plans_update_own on public.study_plans
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists study_plans_delete_own on public.study_plans;
create policy study_plans_delete_own on public.study_plans
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists study_topics_select_own on public.study_topics;
create policy study_topics_select_own on public.study_topics
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists study_topics_insert_own on public.study_topics;
create policy study_topics_insert_own on public.study_topics
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists study_topics_update_own on public.study_topics;
create policy study_topics_update_own on public.study_topics
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists study_topics_delete_own on public.study_topics;
create policy study_topics_delete_own on public.study_topics
  for delete to authenticated using ((select auth.uid()) = user_id);
