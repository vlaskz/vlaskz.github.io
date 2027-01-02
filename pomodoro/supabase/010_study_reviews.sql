-- Spaced reviews for StudyOnSteroids. Additive: existing tables stay.
-- Project: zcfchcuoighgdsajedql

create table if not exists public.study_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  topic_id uuid not null,
  due_day date not null,
  interval_days integer not null default 1,
  step integer not null default 0,
  ease numeric not null default 2.5,
  status text not null default 'pending',
  grade text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null
);

create index if not exists study_reviews_user_due_idx
  on public.study_reviews (user_id, due_day, status);

grant select, insert, update, delete on public.study_reviews to authenticated;
grant select, insert, update, delete on public.study_reviews to service_role;

alter table public.study_reviews enable row level security;

drop policy if exists study_reviews_select_own on public.study_reviews;
create policy study_reviews_select_own on public.study_reviews
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists study_reviews_insert_own on public.study_reviews;
create policy study_reviews_insert_own on public.study_reviews
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists study_reviews_update_own on public.study_reviews;
create policy study_reviews_update_own on public.study_reviews
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists study_reviews_delete_own on public.study_reviews;
create policy study_reviews_delete_own on public.study_reviews
  for delete to authenticated using ((select auth.uid()) = user_id);
