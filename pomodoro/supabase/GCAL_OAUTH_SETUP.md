# Google Calendar permanent connection (#76)

## Cause

SOS previously kept only Supabase `provider_token` in `sessionStorage`. That Google access token expires in ~1 hour and is not restored after a normal Supabase session refresh, so Agenda “fell off” alone.

## Fix

1. OAuth still requests `access_type=offline` + `prompt=consent`.
2. `provider_refresh_token` is POSTed once to the `gcal-oauth` Edge Function and stored in `public.gcal_oauth_tokens` (service_role only; RLS on, no client policies).
3. The front asks the function for a fresh access token when needed / after 401.

## What you must configure (cannot live in the repo)

In the Supabase project `zcfchcuoighgdsajedql` → **Edge Functions → Secrets**, set:

| Secret | Value |
|--------|--------|
| `GOOGLE_OAUTH_CLIENT_SECRET` | Google OAuth client secret (same client used by Supabase Auth → Google) |
| `GOOGLE_OAUTH_CLIENT_ID` | Google OAuth client ID (same client) |

Without these, store still works but refresh returns `SECRET_MISSING` / HTTP 503.

## Apply / deploy

If the agent could not apply them for you:

```bash
# SQL (also in 007_gcal_oauth_tokens.sql)
# run in SQL editor or: supabase db push

# Function
supabase functions deploy gcal-oauth --project-ref zcfchcuoighgdsajedql
```

Or use the Dashboard to create function `gcal-oauth` from `supabase/functions/gcal-oauth/index.ts`.


## Issue hygiene

- Code for Calendar permanence shipped in PR https://github.com/vlaskz/vlaskz.github.io/pull/85.
- Until `GOOGLE_OAUTH_CLIENT_SECRET` and `GOOGLE_OAUTH_CLIENT_ID` are set on the Edge Function, issue #76 remains open (refresh returns `SECRET_MISSING`).
