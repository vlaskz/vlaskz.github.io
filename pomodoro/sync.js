import { getSupabase, getSession } from "./auth.js";
import {
  getAllDocuments,
  getAllNotes,
  getAllScheduledSessions,
  getAllSessions,
  getAllStudyCycles,
  getAllStudyReviews,
  getAllStudyPlans,
  getAllStudyTopics,
  getAllTimers,
  pickNewer,
  putDocument,
  putNote,
  putScheduledSession,
  putSession,
  putStudyCycle,
  putStudyReview,
  putStudyPlan,
  putStudyTopic,
  putTimer,
} from "./db.js";
import { t } from "./i18n.js";

const STORAGE_SYNC = "pomodoro.sync.v1";
const STORAGE_UPLOAD_OFFERED = "pomodoro.sync.uploadOffered.v1";

/**
 * @typedef {{
 *   lastSyncAt: string | null,
 *   lastError: string | null,
 * }} SyncState
 */

export function loadSyncState() {
  try {
    const raw = localStorage.getItem(STORAGE_SYNC);
    if (!raw) return { lastSyncAt: null, lastError: null };
    const parsed = JSON.parse(raw);
    return {
      lastSyncAt: parsed.lastSyncAt || null,
      lastError: parsed.lastError || null,
    };
  } catch {
    return { lastSyncAt: null, lastError: null };
  }
}

function saveSyncState(state) {
  localStorage.setItem(STORAGE_SYNC, JSON.stringify(state));
}

export function wasUploadOffered() {
  return localStorage.getItem(STORAGE_UPLOAD_OFFERED) === "1";
}

export function markUploadOffered() {
  localStorage.setItem(STORAGE_UPLOAD_OFFERED, "1");
}

export function sessionToRemote(local) {
  return {
    id: local.id,
    type: local.type,
    label: local.label,
    status: local.status,
    started_at: local.start,
    ended_at: local.end,
    planned_seconds: Math.round(Number(local.plannedDurationMs || 0) / 1000),
    actual_seconds: Math.round(Number(local.actualDurationMs || 0) / 1000),
    timer_id: local.timerId || null,
    subject: local.subject || null,
    topic_id: local.topicId || null,
    updated_at: local.updatedAt,
    deleted_at: local.deletedAt,
  };
}

export function sessionFromRemote(remote) {
  return {
    id: remote.id,
    type: remote.type,
    label: remote.label ?? null,
    status: remote.status,
    start: remote.started_at,
    end: remote.ended_at,
    plannedDurationMs: Math.round(Number(remote.planned_seconds || 0) * 1000),
    actualDurationMs: Math.round(Number(remote.actual_seconds || 0) * 1000),
    timerId: remote.timer_id ?? null,
    subject: remote.subject ?? null,
    topicId: remote.topic_id ?? null,
    updatedAt: remote.updated_at || remote.ended_at || remote.started_at,
    deletedAt: remote.deleted_at ?? null,
  };
}

export function noteToRemote(local) {
  return {
    id: local.id,
    session_id: local.sessionId,
    timer_id: local.timerId || null,
    topic_id: local.topicId || null,
    title: local.title,
    body: local.body,
    links: local.links || [],
    pinned: Boolean(local.pinned),
    created_at: local.createdAt,
    updated_at: local.updatedAt,
    deleted_at: local.deletedAt,
  };
}

export function noteFromRemote(remote) {
  return {
    id: remote.id,
    sessionId: remote.session_id ?? null,
    timerId: remote.timer_id ?? null,
    topicId: remote.topic_id ?? null,
    title: remote.title || "",
    body: remote.body || "",
    links: Array.isArray(remote.links) ? remote.links : [],
    pinned: Boolean(remote.pinned),
    createdAt: remote.created_at || remote.updated_at,
    updatedAt: remote.updated_at || remote.created_at,
    deletedAt: remote.deleted_at ?? null,
  };
}

export function documentToRemote(local) {
  return {
    id: local.id,
    title: local.title || "Documento",
    body: local.body || "",
    timer_id: local.timerId || null,
    topic_id: local.topicId || null,
    scheduled_id: local.scheduledId || null,
    session_id: local.sessionId || null,
    filename: local.filename || null,
    links: local.links || [],
    annotations: local.annotations || [],
    created_at: local.createdAt,
    updated_at: local.updatedAt,
    deleted_at: local.deletedAt,
  };
}

export function documentFromRemote(remote) {
  return {
    id: remote.id,
    title: remote.title || "Documento",
    body: remote.body || "",
    timerId: remote.timer_id ?? null,
    topicId: remote.topic_id ?? null,
    scheduledId: remote.scheduled_id ?? null,
    sessionId: remote.session_id ?? null,
    filename: remote.filename ?? null,
    links: Array.isArray(remote.links) ? remote.links : [],
    annotations: Array.isArray(remote.annotations) ? remote.annotations : [],
    createdAt: remote.created_at || remote.updated_at,
    updatedAt: remote.updated_at || remote.created_at,
    deletedAt: remote.deleted_at ?? null,
  };
}

export function timerToRemote(local) {
  return {
    id: local.id,
    name: local.name,
    subject: local.subject,
    color: local.color,
    icon: local.icon,
    focus_seconds: local.focusSeconds,
    short_break_seconds: local.shortBreakSeconds,
    long_break_seconds: local.longBreakSeconds,
    long_break_every: local.longBreakEvery,
    settings: local.settings || {},
    sort_order: local.sortOrder,
    archived: Boolean(local.archived),
    created_at: local.createdAt,
    updated_at: local.updatedAt,
    deleted_at: local.deletedAt,
  };
}

export function timerFromRemote(remote) {
  return {
    id: remote.id,
    name: remote.name || "Timer",
    subject: remote.subject ?? null,
    color: remote.color || "#6f4cb0",
    icon: remote.icon || "circle",
    focusSeconds: Number(remote.focus_seconds) || 1500,
    shortBreakSeconds: Number(remote.short_break_seconds) || 300,
    longBreakSeconds: Number(remote.long_break_seconds) || 900,
    longBreakEvery: Number(remote.long_break_every) || 4,
    settings: remote.settings && typeof remote.settings === "object" ? remote.settings : {},
    sortOrder: Number(remote.sort_order) || 0,
    archived: Boolean(remote.archived),
    createdAt: remote.created_at || remote.updated_at,
    updatedAt: remote.updated_at || remote.created_at,
    deletedAt: remote.deleted_at ?? null,
  };
}

export function scheduledToRemote(local) {
  return {
    id: local.id,
    timer_id: local.timerId || null,
    subject: local.subject || null,
    title: local.title || "",
    starts_at: local.startsAt,
    ends_at: local.endsAt,
    note_id: local.noteId || null,
    links: local.links || [],
    status: local.status || "planned",
    created_at: local.createdAt,
    updated_at: local.updatedAt,
    deleted_at: local.deletedAt,
  };
}

export function scheduledFromRemote(remote) {
  return {
    id: remote.id,
    timerId: remote.timer_id ?? null,
    subject: remote.subject ?? null,
    title: remote.title || "",
    startsAt: remote.starts_at,
    endsAt: remote.ends_at,
    noteId: remote.note_id ?? null,
    links: Array.isArray(remote.links) ? remote.links : [],
    status: remote.status || "planned",
    createdAt: remote.created_at || remote.updated_at,
    updatedAt: remote.updated_at || remote.created_at,
    deletedAt: remote.deleted_at ?? null,
  };
}

function isMissingScheduledTable(error) {
  const message = String(error?.message || error || "");
  const code = String(error?.code || "");
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    /scheduled_sessions/i.test(message) ||
    /could not find the table/i.test(message) ||
    /schema cache/i.test(message)
  );
}

function isMissingStudyTable(error) {
  const message = String(error?.message || error || "");
  const code = String(error?.code || "");
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    /study_plans|study_topics|study_cycles|study_reviews/i.test(message)
  );
}

function isMissingDocumentsTable(error) {
  const message = String(error?.message || error || "");
  const code = String(error?.code || "");
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    (/documents/i.test(message) &&
      (/does not exist/i.test(message) ||
        /could not find the table/i.test(message) ||
        /schema cache/i.test(message) ||
        /PGRST205/i.test(message)))
  );
}

async function requireAuthedClient() {
  const session = await getSession();
  if (!session) {
    const err = new Error(t("sync.needLogin"));
    err.code = "SIGNED_OUT";
    throw err;
  }
  return { supabase: getSupabase(), session };
}

/**
 * Merge remote rows into local store using updatedAt LWW.
 * @template T
 * @param {T[]} localRows
 * @param {T[]} remoteRows
 * @param {(row: T) => string} getId
 * @param {(row: T) => Promise<void>} upsert
 */
export async function mergeRemoteIntoLocal(localRows, remoteRows, getId, upsert) {
  const map = new Map(localRows.map((row) => [getId(row), row]));
  let applied = 0;
  for (const remote of remoteRows) {
    const id = getId(remote);
    const local = map.get(id);
    const winner = pickNewer(local, remote);
    if (winner === remote) {
      await upsert(remote);
      applied += 1;
      map.set(id, remote);
    }
  }
  return { applied, map };
}

export async function pullSessionsSince(sinceIso) {
  const { supabase } = await requireAuthedClient();
  let query = supabase.from("sessions").select("*").order("updated_at", { ascending: true });
  if (sinceIso) query = query.gt("updated_at", sinceIso);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(sessionFromRemote);
}

export async function pullNotesSince(sinceIso) {
  const { supabase } = await requireAuthedClient();
  let query = supabase.from("notes").select("*").order("updated_at", { ascending: true });
  if (sinceIso) query = query.gt("updated_at", sinceIso);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(noteFromRemote);
}

export async function pullTimersSince(sinceIso) {
  const { supabase } = await requireAuthedClient();
  let query = supabase.from("timers").select("*").order("updated_at", { ascending: true });
  if (sinceIso) query = query.gt("updated_at", sinceIso);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(timerFromRemote);
}

export async function pullScheduledSince(sinceIso) {
  const { supabase } = await requireAuthedClient();
  let query = supabase.from("scheduled_sessions").select("*").order("updated_at", { ascending: true });
  if (sinceIso) query = query.gt("updated_at", sinceIso);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(scheduledFromRemote);
}

export async function pullUserSettings() {
  const { supabase, session } = await requireAuthedClient();
  const { data, error } = await supabase
    .from("user_settings")
    .select("settings, updated_at")
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function pushSessions(locals) {
  if (!locals.length) return { upserted: 0 };
  const { supabase } = await requireAuthedClient();
  const payload = locals.map(sessionToRemote);
  const { error } = await supabase.from("sessions").upsert(payload, { onConflict: "id" });
  if (error) throw error;
  return { upserted: payload.length };
}

export async function pushNotes(locals) {
  if (!locals.length) return { upserted: 0 };
  const { supabase } = await requireAuthedClient();
  const payload = locals.map(noteToRemote);
  const { error } = await supabase.from("notes").upsert(payload, { onConflict: "id" });
  if (error) throw error;
  return { upserted: payload.length };
}

export async function pullDocumentsSince(sinceIso) {
  const { supabase } = await requireAuthedClient();
  let query = supabase.from("documents").select("*").order("updated_at", { ascending: true });
  if (sinceIso) query = query.gt("updated_at", sinceIso);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(documentFromRemote);
}

export async function pushDocuments(locals) {
  if (!locals.length) return { upserted: 0 };
  const { supabase, session } = await requireAuthedClient();
  const payload = locals.map((row) => ({ ...documentToRemote(row), user_id: session.user.id }));
  const { error } = await supabase.from("documents").upsert(payload, { onConflict: "id" });
  if (error) throw error;
  return { upserted: payload.length };
}

export async function pushTimers(locals) {
  if (!locals.length) return { upserted: 0 };
  const { supabase } = await requireAuthedClient();
  const payload = locals.map(timerToRemote);
  const { error } = await supabase.from("timers").upsert(payload, { onConflict: "id" });
  if (error) throw error;
  return { upserted: payload.length };
}

export async function pushScheduled(locals) {
  if (!locals.length) return { upserted: 0 };
  const { supabase, session } = await requireAuthedClient();
  const payload = locals.map((row) => ({
    ...scheduledToRemote(row),
    user_id: session.user.id,
  }));
  const { error } = await supabase.from("scheduled_sessions").upsert(payload, { onConflict: "id" });
  if (error) throw error;
  return { upserted: payload.length };
}

export function planToRemote(local) {
  return {
    id: local.id,
    name: local.name || "Plano",
    created_at: local.createdAt,
    updated_at: local.updatedAt,
    deleted_at: local.deletedAt,
  };
}

export function planFromRemote(remote) {
  return {
    id: remote.id,
    name: remote.name || "Plano",
    createdAt: remote.created_at || remote.updated_at,
    updatedAt: remote.updated_at || remote.created_at,
    deletedAt: remote.deleted_at ?? null,
  };
}

export function topicToRemote(local) {
  return {
    id: local.id,
    plan_id: local.planId,
    parent_id: local.parentId || null,
    title: local.title || "Tópico",
    status: local.status || "unseen",
    level: Number(local.level) || 0,
    sort_order: Number(local.sortOrder) || 0,
    timer_id: local.timerId || null,
    created_at: local.createdAt,
    updated_at: local.updatedAt,
    deleted_at: local.deletedAt,
  };
}

export function topicFromRemote(remote) {
  return {
    id: remote.id,
    planId: remote.plan_id,
    parentId: remote.parent_id ?? null,
    title: remote.title || "Tópico",
    status: remote.status || "unseen",
    level: Number(remote.level) || 0,
    sortOrder: Number(remote.sort_order) || 0,
    timerId: remote.timer_id ?? null,
    createdAt: remote.created_at || remote.updated_at,
    updatedAt: remote.updated_at || remote.created_at,
    deletedAt: remote.deleted_at ?? null,
  };
}

export async function pullStudyPlansSince(sinceIso) {
  const { supabase } = await requireAuthedClient();
  let query = supabase.from("study_plans").select("*").order("updated_at", { ascending: true });
  if (sinceIso) query = query.gt("updated_at", sinceIso);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(planFromRemote);
}

export async function pullStudyTopicsSince(sinceIso) {
  const { supabase } = await requireAuthedClient();
  let query = supabase.from("study_topics").select("*").order("updated_at", { ascending: true });
  if (sinceIso) query = query.gt("updated_at", sinceIso);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(topicFromRemote);
}

export async function pushStudyPlans(locals) {
  if (!locals.length) return { upserted: 0 };
  const { supabase, session } = await requireAuthedClient();
  const payload = locals.map((row) => ({ ...planToRemote(row), user_id: session.user.id }));
  const { error } = await supabase.from("study_plans").upsert(payload, { onConflict: "id" });
  if (error) throw error;
  return { upserted: payload.length };
}

export function cycleToRemote(local) {
  return {
    id: local.id,
    plan_id: local.planId,
    cursor: Number(local.cursor) || 0,
    lap: Number(local.lap) || 1,
    items: Array.isArray(local.items) ? local.items : [],
    created_at: local.createdAt,
    updated_at: local.updatedAt,
    deleted_at: local.deletedAt,
  };
}

export function cycleFromRemote(remote) {
  return {
    id: remote.id,
    planId: remote.plan_id,
    cursor: Number(remote.cursor) || 0,
    lap: Number(remote.lap) || 1,
    items: Array.isArray(remote.items) ? remote.items : [],
    createdAt: remote.created_at || remote.updated_at,
    updatedAt: remote.updated_at || remote.created_at,
    deletedAt: remote.deleted_at ?? null,
  };
}

export async function pullStudyCyclesSince(sinceIso) {
  const { supabase } = await requireAuthedClient();
  let query = supabase.from("study_cycles").select("*").order("updated_at", { ascending: true });
  if (sinceIso) query = query.gt("updated_at", sinceIso);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(cycleFromRemote);
}

export async function pushStudyCycles(locals) {
  if (!locals.length) return { upserted: 0 };
  const { supabase, session } = await requireAuthedClient();
  const payload = locals.map((row) => ({ ...cycleToRemote(row), user_id: session.user.id }));
  const { error } = await supabase.from("study_cycles").upsert(payload, { onConflict: "id" });
  if (error) throw error;
  return { upserted: payload.length };
}

export function reviewToRemote(local) {
  return {
    id: local.id,
    topic_id: local.topicId,
    due_day: local.dueDay,
    interval_days: Number(local.intervalDays) || 1,
    step: Number(local.step) || 0,
    ease: Number(local.ease) || 2.5,
    status: local.status || "pending",
    grade: local.grade || null,
    created_at: local.createdAt,
    updated_at: local.updatedAt,
    deleted_at: local.deletedAt,
  };
}

export function reviewFromRemote(remote) {
  return {
    id: remote.id,
    topicId: remote.topic_id,
    dueDay: String(remote.due_day || "").slice(0, 10),
    intervalDays: Number(remote.interval_days) || 1,
    step: Number(remote.step) || 0,
    ease: Number(remote.ease) || 2.5,
    status: remote.status || "pending",
    grade: remote.grade || null,
    createdAt: remote.created_at || remote.updated_at,
    updatedAt: remote.updated_at || remote.created_at,
    deletedAt: remote.deleted_at ?? null,
  };
}

export async function pullStudyReviewsSince(sinceIso) {
  const { supabase } = await requireAuthedClient();
  let query = supabase.from("study_reviews").select("*").order("updated_at", { ascending: true });
  if (sinceIso) query = query.gt("updated_at", sinceIso);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(reviewFromRemote);
}

export async function pushStudyReviews(locals) {
  if (!locals.length) return { upserted: 0 };
  const { supabase, session } = await requireAuthedClient();
  const payload = locals.map((row) => ({ ...reviewToRemote(row), user_id: session.user.id }));
  const { error } = await supabase.from("study_reviews").upsert(payload, { onConflict: "id" });
  if (error) throw error;
  return { upserted: payload.length };
}

export async function pushStudyTopics(locals) {
  if (!locals.length) return { upserted: 0 };
  const { supabase, session } = await requireAuthedClient();
  const payload = locals.map((row) => ({ ...topicToRemote(row), user_id: session.user.id }));
  const { error } = await supabase.from("study_topics").upsert(payload, { onConflict: "id" });
  if (error) throw error;
  return { upserted: payload.length };
}

export async function pushUserSettings(settings) {
  const { supabase, session } = await requireAuthedClient();
  const { error } = await supabase.from("user_settings").upsert(
    {
      user_id: session.user.id,
      settings,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
  if (error) throw error;
}

/**
 * Full bidirectional sync. Local-first: UI already wrote locally; this pushes dirtied rows
 * and pulls remote changes since last sync.
 */
export async function runSync({ settings, onSettingsFromRemote } = {}) {
  const state = loadSyncState();
  try {
    const since = state.lastSyncAt;
    const localSessions = await getAllSessions({ includeDeleted: true });
    const localNotes = await getAllNotes({ includeDeleted: true });
    const localTimers = await getAllTimers({ includeDeleted: true, includeArchived: true });
    const localScheduled = await getAllScheduledSessions({ includeDeleted: true });
    const localDocuments = await getAllDocuments({ includeDeleted: true });
    const localPlans = await getAllStudyPlans({ includeDeleted: true });
    const localTopics = await getAllStudyTopics({ includeDeleted: true });
    const localCycles = await getAllStudyCycles({ includeDeleted: true });
    const localReviews = await getAllStudyReviews({ includeDeleted: true });

    const remoteSessions = await pullSessionsSince(since);
    const remoteNotes = await pullNotesSince(since);
    const remoteTimers = await pullTimersSince(since);
    let remoteScheduled = [];
    let scheduledSyncOk = true;
    try {
      remoteScheduled = await pullScheduledSince(since);
    } catch (err) {
      scheduledSyncOk = false;
      if (!isMissingScheduledTable(err)) throw err;
    }
    let remoteDocuments = [];
    let documentsSyncOk = true;
    try {
      remoteDocuments = await pullDocumentsSince(since);
    } catch (err) {
      documentsSyncOk = false;
      if (!isMissingDocumentsTable(err)) throw err;
    }
    let remotePlans = [];
    let remoteTopics = [];
    let remoteCycles = [];
    let remoteReviews = [];
    let studySyncOk = true;
    try {
      remotePlans = await pullStudyPlansSince(since);
      remoteTopics = await pullStudyTopicsSince(since);
      remoteCycles = await pullStudyCyclesSince(since);
      remoteReviews = await pullStudyReviewsSince(since);
    } catch (err) {
      studySyncOk = false;
      if (!isMissingStudyTable(err)) throw err;
    }

    await mergeRemoteIntoLocal(localTimers, remoteTimers, (r) => r.id, putTimer);
    await mergeRemoteIntoLocal(localSessions, remoteSessions, (r) => r.id, putSession);
    await mergeRemoteIntoLocal(localNotes, remoteNotes, (r) => r.id, putNote);
    if (scheduledSyncOk) {
      await mergeRemoteIntoLocal(localScheduled, remoteScheduled, (r) => r.id, putScheduledSession);
    }
    if (documentsSyncOk) {
      await mergeRemoteIntoLocal(localDocuments, remoteDocuments, (r) => r.id, putDocument);
    }
    if (studySyncOk) {
      await mergeRemoteIntoLocal(localPlans, remotePlans, (r) => r.id, putStudyPlan);
      await mergeRemoteIntoLocal(localTopics, remoteTopics, (r) => r.id, putStudyTopic);
      await mergeRemoteIntoLocal(localCycles, remoteCycles, (r) => r.id, putStudyCycle);
      await mergeRemoteIntoLocal(localReviews, remoteReviews, (r) => r.id, putStudyReview);
    }

    const sessionsToPush = localSessions.filter(
      (row) => !since || String(row.updatedAt) > String(since)
    );
    const notesToPush = localNotes.filter(
      (row) => !since || String(row.updatedAt) > String(since)
    );
    const timersToPush = localTimers.filter(
      (row) => !since || String(row.updatedAt) > String(since)
    );

    const afterSessions = await getAllSessions({ includeDeleted: true });
    const afterNotes = await getAllNotes({ includeDeleted: true });
    const afterTimers = await getAllTimers({ includeDeleted: true, includeArchived: true });
    const afterScheduled = await getAllScheduledSessions({ includeDeleted: true });
    const afterDocuments = await getAllDocuments({ includeDeleted: true });
    const afterPlans = await getAllStudyPlans({ includeDeleted: true });
    const afterTopics = await getAllStudyTopics({ includeDeleted: true });
    const afterCycles = await getAllStudyCycles({ includeDeleted: true });
    const afterReviews = await getAllStudyReviews({ includeDeleted: true });
    const pushS = afterSessions.filter((row) => !since || String(row.updatedAt) > String(since));
    const pushN = afterNotes.filter((row) => !since || String(row.updatedAt) > String(since));
    const pushT = afterTimers.filter((row) => !since || String(row.updatedAt) > String(since));
    const pushSch = afterScheduled.filter((row) => !since || String(row.updatedAt) > String(since));
    const pushDoc = afterDocuments.filter((row) => !since || String(row.updatedAt) > String(since));
    const pushPlans = afterPlans.filter((row) => !since || String(row.updatedAt) > String(since));
    const pushTopics = afterTopics.filter((row) => !since || String(row.updatedAt) > String(since));
    const pushCycles = afterCycles.filter((row) => !since || String(row.updatedAt) > String(since));
    const pushReviews = afterReviews.filter((row) => !since || String(row.updatedAt) > String(since));

    await pushTimers(pushT.length ? pushT : timersToPush);
    await pushSessions(pushS.length ? pushS : sessionsToPush);
    await pushNotes(pushN.length ? pushN : notesToPush);
    if (scheduledSyncOk) {
      try {
        await pushScheduled(pushSch);
      } catch (err) {
        if (!isMissingScheduledTable(err)) throw err;
      }
    }
    if (documentsSyncOk) {
      try {
        await pushDocuments(pushDoc);
      } catch (err) {
        if (!isMissingDocumentsTable(err)) throw err;
      }
    }
    if (studySyncOk) {
      try {
        await pushStudyPlans(pushPlans);
        await pushStudyTopics(pushTopics);
        await pushStudyCycles(pushCycles);
        await pushStudyReviews(pushReviews);
      } catch (err) {
        if (!isMissingStudyTable(err)) throw err;
      }
    }

    if (settings) {
      const remoteSettings = await pullUserSettings();
      if (remoteSettings?.settings && typeof onSettingsFromRemote === "function") {
        const remoteUpdated = remoteSettings.updated_at || null;
        const localUpdated = settings._updatedAt || null;
        if (!localUpdated || (remoteUpdated && String(remoteUpdated) >= String(localUpdated))) {
          onSettingsFromRemote(remoteSettings.settings);
        } else {
          await pushUserSettings(settings);
        }
      } else {
        await pushUserSettings(settings);
      }
    }

    const next = { lastSyncAt: new Date().toISOString(), lastError: null };
    saveSyncState(next);
    return {
      ok: true,
      ...next,
      pulledSessions: remoteSessions.length,
      pulledNotes: remoteNotes.length,
      pulledTimers: remoteTimers.length,
      pulledDocuments: remoteDocuments.length,
      pushedSessions: (pushS.length ? pushS : sessionsToPush).length,
      pushedNotes: (pushN.length ? pushN : notesToPush).length,
      pushedTimers: (pushT.length ? pushT : timersToPush).length,
      pushedDocuments: pushDoc.length,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const next = { ...loadSyncState(), lastError: message };
    saveSyncState(next);
    return { ok: false, error: message, code: err?.code || null };
  }
}

export async function uploadAllLocal({ settings } = {}) {
  const sessions = await getAllSessions({ includeDeleted: true });
  const notes = await getAllNotes({ includeDeleted: true });
  const timers = await getAllTimers({ includeDeleted: true, includeArchived: true });
  const scheduled = await getAllScheduledSessions({ includeDeleted: true });
  const documents = await getAllDocuments({ includeDeleted: true });
  const plans = await getAllStudyPlans({ includeDeleted: true });
  const topics = await getAllStudyTopics({ includeDeleted: true });
  const cycles = await getAllStudyCycles({ includeDeleted: true });
  const reviews = await getAllStudyReviews({ includeDeleted: true });
  await pushTimers(timers);
  await pushSessions(sessions);
  await pushNotes(notes);
  try {
    await pushScheduled(scheduled);
  } catch (err) {
    if (!isMissingScheduledTable(err)) throw err;
  }
  try {
    await pushDocuments(documents);
  } catch (err) {
    if (!isMissingDocumentsTable(err)) throw err;
  }
  try {
    await pushStudyPlans(plans);
    await pushStudyTopics(topics);
    await pushStudyCycles(cycles);
    await pushStudyReviews(reviews);
  } catch (err) {
    if (!isMissingStudyTable(err)) throw err;
  }
  if (settings) await pushUserSettings(settings);
  const next = { lastSyncAt: new Date().toISOString(), lastError: null };
  saveSyncState(next);
  markUploadOffered();
  return {
    sessions: sessions.length,
    notes: notes.length,
    timers: timers.length,
    scheduled: scheduled.length,
    documents: documents.length,
    plans: plans.length,
    topics: topics.length,
    cycles: cycles.length,
    reviews: reviews.length,
  };
}

/** Graceful probe: signed-out calls should fail without crashing the app. */
export async function probeRlsWhenSignedOut() {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase.from("sessions").select("id").limit(1);
    if (error) return { ok: false, reason: error.message || String(error) };
    return { ok: true, rows: data?.length || 0 };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }
}
