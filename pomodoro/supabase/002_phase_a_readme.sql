-- Phase A (issue #21): per-session durations + agenda "done" blocks
-- Project: zcfchcuoighgdsajedql
--
-- No schema change is required for Phase A.
--
-- Justification:
--   Completed focus sessions are already stored in public.sessions (type='foco',
--   status='concluida') and synced by the PWA. The agenda renders these as
--   distinct "done" blocks (source=done) alongside planned rows from
--   public.scheduled_sessions (status='planned'|'active').
--   When a scheduled block is finished, the client sets scheduled_sessions.status
--   to 'done' (already allowed by 001_scheduled_sessions.sql).
--
-- Session-scoped duration presets live in localStorage
-- (pomodoro.sessionPlan.v1 / pomodoro.sessionPlan.recent.v1) and do not need
-- Postgres until a future sync of custom presets is desired.
--
-- Apply: nothing. Keep this file for audit trail. Phase B/C add new tables.

select 1;
