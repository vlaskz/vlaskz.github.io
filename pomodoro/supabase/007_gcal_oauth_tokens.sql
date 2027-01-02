-- Google Calendar OAuth tokens (refresh on server). Apply via migration or SQL editor.
-- Project: zcfchcuoighgdsajedql
-- Client never reads refresh_token; only the Edge Function (service_role) touches this table.

create table if not exists public.gcal_oauth_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text not null,
  access_token text null,
  expires_at timestamptz null,
  account_email text null,
  scope text null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

comment on table public.gcal_oauth_tokens is
  'Refresh/access tokens for Google Calendar. Written only by Edge Function (service_role).';
comment on column public.gcal_oauth_tokens.refresh_token is
  'Google OAuth refresh token (offline). Never expose to the browser.';

alter table public.gcal_oauth_tokens enable row level security;

-- No policies for authenticated/anon: clients cannot SELECT/INSERT via PostgREST.
-- service_role bypasses RLS and is used by the gcal-oauth Edge Function.

revoke all on table public.gcal_oauth_tokens from anon, authenticated, public;
grant select, insert, update, delete on table public.gcal_oauth_tokens to service_role;
