/** IndexedDB persistence for Pomodoro sessions, notes, and timers (local-first). */

const DB_NAME = "pomodoro-db";
const DB_VERSION = 4;
const SESSIONS = "sessions";
const NOTES = "notes";
const TIMERS = "timers";
const SCHEDULED = "scheduled";

/**
 * @typedef {'foco' | 'pausa_curta' | 'pausa_longa'} SessionType
 * @typedef {'concluida' | 'pulada' | 'interrompida'} SessionStatus
 * @typedef {{ title: string, url: string }} NoteLink
 * @typedef {{
 *   id: string,
 *   type: SessionType,
 *   start: string,
 *   end: string,
 *   plannedDurationMs: number,
 *   actualDurationMs: number,
 *   status: SessionStatus,
 *   label: string | null,
 *   timerId: string | null,
 *   subject: string | null,
 *   updatedAt: string,
 *   deletedAt: string | null,
 * }} SessionRecord
 * @typedef {{
 *   id: string,
 *   sessionId: string | null,
 *   timerId: string | null,
 *   title: string,
 *   body: string,
 *   links: NoteLink[],
 *   pinned: boolean,
 *   createdAt: string,
 *   updatedAt: string,
 *   deletedAt: string | null,
 * }} NoteRecord
 * @typedef {{
 *   id: string,
 *   name: string,
 *   subject: string | null,
 *   color: string,
 *   icon: string,
 *   focusSeconds: number,
 *   shortBreakSeconds: number,
 *   longBreakSeconds: number,
 *   longBreakEvery: number,
 *   settings: object,
 *   sortOrder: number,
 *   archived: boolean,
 *   createdAt: string,
 *   updatedAt: string,
 *   deletedAt: string | null,
 * }} TimerRecord
 * @typedef {{
 *   id: string,
 *   timerId: string | null,
 *   subject: string | null,
 *   title: string | null,
 *   startsAt: string,
 *   endsAt: string,
 *   noteId: string | null,
 *   links: NoteLink[],
 *   status: 'planned' | 'active' | 'done' | 'skipped' | 'cancelled',
 *   createdAt: string,
 *   updatedAt: string,
 *   deletedAt: string | null,
 * }} ScheduledRecord
 */

/** @type {Promise<IDBDatabase> | null} */
let dbPromise = null;

export const DEFAULT_TIMER_ID_KEY = "pomodoro.defaultTimerId.v1";
export const ACTIVE_TIMER_ID_KEY = "pomodoro.activeTimerId.v1";

export const TIMER_COLORS = [
  "#6f4cb0",
  "#1f7d7c",
  "#1a7a52",
  "#b06a3c",
  "#3c6ab0",
  "#a04a7a",
  "#7a8a3c",
  "#4a5a8a",
];

export const TIMER_ICONS = ["circle", "book", "code", "flask", "pen", "music", "bolt", "leaf"];

export function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || "")
  );
}

export function nowIso() {
  return new Date().toISOString();
}

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error || new Error("Falha ao abrir o banco local."));
    req.onupgradeneeded = (event) => {
      const db = req.result;
      const tx = req.transaction;
      const oldVersion = event.oldVersion || 0;

      if (!db.objectStoreNames.contains(SESSIONS)) {
        const store = db.createObjectStore(SESSIONS, { keyPath: "id" });
        store.createIndex("start", "start", { unique: false });
        store.createIndex("end", "end", { unique: false });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
        store.createIndex("timerId", "timerId", { unique: false });
      } else if (tx) {
        const store = tx.objectStore(SESSIONS);
        if (oldVersion < 2 && !store.indexNames.contains("updatedAt")) {
          store.createIndex("updatedAt", "updatedAt", { unique: false });
        }
        if (oldVersion < 3 && !store.indexNames.contains("timerId")) {
          store.createIndex("timerId", "timerId", { unique: false });
        }
      }

      if (!db.objectStoreNames.contains(NOTES)) {
        const notes = db.createObjectStore(NOTES, { keyPath: "id" });
        notes.createIndex("updatedAt", "updatedAt", { unique: false });
        notes.createIndex("sessionId", "sessionId", { unique: false });
        notes.createIndex("timerId", "timerId", { unique: false });
      } else if (tx && oldVersion < 3) {
        const notes = tx.objectStore(NOTES);
        if (!notes.indexNames.contains("timerId")) {
          notes.createIndex("timerId", "timerId", { unique: false });
        }
      }

      if (!db.objectStoreNames.contains(TIMERS)) {
        const timers = db.createObjectStore(TIMERS, { keyPath: "id" });
        timers.createIndex("updatedAt", "updatedAt", { unique: false });
        timers.createIndex("sortOrder", "sortOrder", { unique: false });
      }

      if (!db.objectStoreNames.contains(SCHEDULED)) {
        const scheduled = db.createObjectStore(SCHEDULED, { keyPath: "id" });
        scheduled.createIndex("startsAt", "startsAt", { unique: false });
        scheduled.createIndex("updatedAt", "updatedAt", { unique: false });
        scheduled.createIndex("timerId", "timerId", { unique: false });
      }
    };
    req.onsuccess = async () => {
      const db = req.result;
      try {
        await migrateSessionShape(db);
        await migrateNotesShape(db);
        await ensureDefaultTimer(db);
      } catch {
        // Best-effort migration.
      }
      resolve(db);
    };
  });
  return dbPromise;
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Erro na transação do banco local."));
    tx.onabort = () => reject(tx.error || new Error("Transação cancelada."));
  });
}

function requestToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Ensure v1 rows gain updatedAt/deletedAt and v3 timer fields. */
async function migrateSessionShape(db) {
  await new Promise((resolve, reject) => {
    const tx = db.transaction(SESSIONS, "readwrite");
    const store = tx.objectStore(SESSIONS);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = req.result || [];
      for (const row of rows) {
        let changed = false;
        if (!row.updatedAt) {
          row.updatedAt = row.end || row.start || nowIso();
          changed = true;
        }
        if (!("deletedAt" in row)) {
          row.deletedAt = null;
          changed = true;
        }
        if (!("timerId" in row)) {
          row.timerId = null;
          changed = true;
        }
        if (!("subject" in row)) {
          row.subject = null;
          changed = true;
        }
        if (!isUuid(row.id)) {
          const oldId = row.id;
          row.id = createId();
          store.delete(oldId);
          changed = true;
        }
        if (changed) store.put(row);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function migrateNotesShape(db) {
  await new Promise((resolve, reject) => {
    const tx = db.transaction(NOTES, "readwrite");
    const store = tx.objectStore(NOTES);
    const req = store.getAll();
    req.onsuccess = () => {
      for (const row of req.result || []) {
        let changed = false;
        if (!("timerId" in row)) {
          row.timerId = null;
          changed = true;
        }
        if (changed) store.put(row);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function readLegacySettingsMinutes() {
  try {
    const raw = localStorage.getItem("pomodoro.settings.v1");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      focus: Number(parsed.focus) || 25,
      shortBreak: Number(parsed.shortBreak) || 5,
      longBreak: Number(parsed.longBreak) || 15,
      sessionsUntilLong: Number(parsed.sessionsUntilLong) || 4,
    };
  } catch {
    return null;
  }
}

export function createDefaultTimerRecord(partial = {}) {
  const legacy = readLegacySettingsMinutes();
  const stamp = nowIso();
  const id = partial.id || localStorage.getItem(DEFAULT_TIMER_ID_KEY) || createId();
  try {
    localStorage.setItem(DEFAULT_TIMER_ID_KEY, id);
  } catch {
    /* ignore */
  }
  return normalizeTimerLocal({
    id,
    name: "Geral",
    subject: "Geral",
    color: TIMER_COLORS[0],
    icon: "circle",
    focusSeconds: Math.round((legacy?.focus || 25) * 60),
    shortBreakSeconds: Math.round((legacy?.shortBreak || 5) * 60),
    longBreakSeconds: Math.round((legacy?.longBreak || 15) * 60),
    longBreakEvery: legacy?.sessionsUntilLong || 4,
    settings: {},
    sortOrder: 0,
    archived: false,
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
    ...partial,
  });
}

async function ensureDefaultTimer(db) {
  await new Promise((resolve, reject) => {
    const tx = db.transaction(TIMERS, "readwrite");
    const store = tx.objectStore(TIMERS);
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = (req.result || []).filter((r) => !r.deletedAt);
      if (rows.length === 0) {
        store.put(createDefaultTimerRecord());
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function normalizeSessionLocal(record) {
  return {
    ...record,
    timerId: record.timerId || null,
    subject: record.subject ?? null,
    updatedAt: record.updatedAt || nowIso(),
    deletedAt: record.deletedAt ?? null,
  };
}

function normalizeNoteLocal(record) {
  return {
    ...record,
    sessionId: record.sessionId || null,
    timerId: record.timerId || null,
    title: record.title || "",
    body: record.body || "",
    links: Array.isArray(record.links) ? record.links : [],
    pinned: Boolean(record.pinned),
    createdAt: record.createdAt || nowIso(),
    updatedAt: record.updatedAt || nowIso(),
    deletedAt: record.deletedAt ?? null,
  };
}

function normalizeTimerLocal(record) {
  return {
    id: record.id,
    name: String(record.name || "Timer").trim().slice(0, 80) || "Timer",
    subject: record.subject != null && String(record.subject).trim() ? String(record.subject).trim().slice(0, 80) : null,
    color: String(record.color || TIMER_COLORS[0]),
    icon: String(record.icon || "circle"),
    focusSeconds: Math.max(60, Math.round(Number(record.focusSeconds) || 1500)),
    shortBreakSeconds: Math.max(60, Math.round(Number(record.shortBreakSeconds) || 300)),
    longBreakSeconds: Math.max(60, Math.round(Number(record.longBreakSeconds) || 900)),
    longBreakEvery: Math.max(1, Math.round(Number(record.longBreakEvery) || 4)),
    settings: record.settings && typeof record.settings === "object" ? record.settings : {},
    sortOrder: Number.isFinite(Number(record.sortOrder)) ? Number(record.sortOrder) : 0,
    archived: Boolean(record.archived),
    createdAt: record.createdAt || nowIso(),
    updatedAt: record.updatedAt || nowIso(),
    deletedAt: record.deletedAt ?? null,
  };
}

/** @param {{ includeDeleted?: boolean }} [opts] */
export async function getAllSessions(opts = {}) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSIONS, "readonly");
    const req = tx.objectStore(SESSIONS).getAll();
    req.onsuccess = () => {
      let rows = (req.result || []).map(normalizeSessionLocal);
      if (!opts.includeDeleted) rows = rows.filter((r) => !r.deletedAt);
      rows.sort((a, b) => String(b.start).localeCompare(String(a.start)));
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

/** @param {SessionRecord} record */
export async function putSession(record) {
  const db = await openDb();
  const tx = db.transaction(SESSIONS, "readwrite");
  const next = normalizeSessionLocal({
    ...record,
    updatedAt: record.updatedAt || nowIso(),
  });
  tx.objectStore(SESSIONS).put(next);
  await txDone(tx);
  return next;
}

/** @param {SessionRecord[]} records */
export async function putSessions(records) {
  const db = await openDb();
  const tx = db.transaction(SESSIONS, "readwrite");
  const store = tx.objectStore(SESSIONS);
  for (const record of records) {
    store.put(
      normalizeSessionLocal({
        ...record,
        updatedAt: record.updatedAt || nowIso(),
      })
    );
  }
  await txDone(tx);
}

/** Soft-delete by default. */
export async function deleteSession(id, { hard = false } = {}) {
  const db = await openDb();
  const tx = db.transaction(SESSIONS, "readwrite");
  const store = tx.objectStore(SESSIONS);
  if (hard) {
    store.delete(id);
  } else {
    const existing = await requestToPromise(store.get(id));
    if (existing) {
      existing.deletedAt = nowIso();
      existing.updatedAt = nowIso();
      store.put(normalizeSessionLocal(existing));
    }
  }
  await txDone(tx);
}

export async function clearSessions({ hard = false } = {}) {
  const db = await openDb();
  const tx = db.transaction(SESSIONS, "readwrite");
  const store = tx.objectStore(SESSIONS);
  if (hard) {
    store.clear();
  } else {
    const rows = await requestToPromise(store.getAll());
    const stamp = nowIso();
    for (const row of rows || []) {
      if (row.deletedAt) continue;
      row.deletedAt = stamp;
      row.updatedAt = stamp;
      store.put(normalizeSessionLocal(row));
    }
  }
  await txDone(tx);
}

export async function replaceSessions(records) {
  const db = await openDb();
  const tx = db.transaction(SESSIONS, "readwrite");
  const store = tx.objectStore(SESSIONS);
  store.clear();
  const stamp = nowIso();
  for (const record of records) {
    store.put(
      normalizeSessionLocal({
        ...record,
        updatedAt: record.updatedAt || stamp,
        deletedAt: record.deletedAt ?? null,
      })
    );
  }
  await txDone(tx);
}

/** @param {{ includeDeleted?: boolean }} [opts] */
export async function getAllNotes(opts = {}) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(NOTES, "readonly");
    const req = tx.objectStore(NOTES).getAll();
    req.onsuccess = () => {
      let rows = (req.result || []).map(normalizeNoteLocal);
      if (!opts.includeDeleted) rows = rows.filter((r) => !r.deletedAt);
      rows.sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return String(b.updatedAt).localeCompare(String(a.updatedAt));
      });
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

/** @param {string} id */
export async function getNote(id) {
  const db = await openDb();
  const tx = db.transaction(NOTES, "readonly");
  const row = await requestToPromise(tx.objectStore(NOTES).get(id));
  return row ? normalizeNoteLocal(row) : null;
}

/** @param {NoteRecord} record */
export async function putNote(record) {
  const db = await openDb();
  const tx = db.transaction(NOTES, "readwrite");
  const next = normalizeNoteLocal({
    ...record,
    updatedAt: record.updatedAt || nowIso(),
  });
  tx.objectStore(NOTES).put(next);
  await txDone(tx);
  return next;
}

/** @param {NoteRecord[]} records */
export async function putNotes(records) {
  const db = await openDb();
  const tx = db.transaction(NOTES, "readwrite");
  const store = tx.objectStore(NOTES);
  for (const record of records) {
    store.put(
      normalizeNoteLocal({
        ...record,
        updatedAt: record.updatedAt || nowIso(),
      })
    );
  }
  await txDone(tx);
}

export async function deleteNote(id, { hard = false } = {}) {
  const db = await openDb();
  const tx = db.transaction(NOTES, "readwrite");
  const store = tx.objectStore(NOTES);
  if (hard) {
    store.delete(id);
  } else {
    const existing = await requestToPromise(store.get(id));
    if (existing) {
      existing.deletedAt = nowIso();
      existing.updatedAt = nowIso();
      store.put(normalizeNoteLocal(existing));
    }
  }
  await txDone(tx);
}

export async function clearNotes({ hard = false } = {}) {
  const db = await openDb();
  const tx = db.transaction(NOTES, "readwrite");
  const store = tx.objectStore(NOTES);
  if (hard) {
    store.clear();
  } else {
    const rows = await requestToPromise(store.getAll());
    const stamp = nowIso();
    for (const row of rows || []) {
      if (row.deletedAt) continue;
      row.deletedAt = stamp;
      row.updatedAt = stamp;
      store.put(normalizeNoteLocal(row));
    }
  }
  await txDone(tx);
}

export async function replaceNotes(records) {
  const db = await openDb();
  const tx = db.transaction(NOTES, "readwrite");
  const store = tx.objectStore(NOTES);
  store.clear();
  const stamp = nowIso();
  for (const record of records) {
    store.put(
      normalizeNoteLocal({
        ...record,
        updatedAt: record.updatedAt || stamp,
        deletedAt: record.deletedAt ?? null,
      })
    );
  }
  await txDone(tx);
}

/** @param {{ includeDeleted?: boolean, includeArchived?: boolean }} [opts] */
export async function getAllTimers(opts = {}) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TIMERS, "readonly");
    const req = tx.objectStore(TIMERS).getAll();
    req.onsuccess = () => {
      let rows = (req.result || []).map(normalizeTimerLocal);
      if (!opts.includeDeleted) rows = rows.filter((r) => !r.deletedAt);
      if (!opts.includeArchived) rows = rows.filter((r) => !r.archived);
      rows.sort((a, b) => a.sortOrder - b.sortOrder || String(a.name).localeCompare(String(b.name)));
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getTimer(id) {
  const db = await openDb();
  const tx = db.transaction(TIMERS, "readonly");
  const row = await requestToPromise(tx.objectStore(TIMERS).get(id));
  return row ? normalizeTimerLocal(row) : null;
}

/** @param {TimerRecord} record */
export async function putTimer(record) {
  const db = await openDb();
  const tx = db.transaction(TIMERS, "readwrite");
  const next = normalizeTimerLocal({
    ...record,
    updatedAt: record.updatedAt || nowIso(),
  });
  tx.objectStore(TIMERS).put(next);
  await txDone(tx);
  return next;
}

/** @param {TimerRecord[]} records */
export async function putTimers(records) {
  const db = await openDb();
  const tx = db.transaction(TIMERS, "readwrite");
  const store = tx.objectStore(TIMERS);
  for (const record of records) {
    store.put(
      normalizeTimerLocal({
        ...record,
        updatedAt: record.updatedAt || nowIso(),
      })
    );
  }
  await txDone(tx);
}

export async function deleteTimer(id, { hard = false } = {}) {
  const db = await openDb();
  const tx = db.transaction(TIMERS, "readwrite");
  const store = tx.objectStore(TIMERS);
  if (hard) {
    store.delete(id);
  } else {
    const existing = await requestToPromise(store.get(id));
    if (existing) {
      existing.deletedAt = nowIso();
      existing.updatedAt = nowIso();
      store.put(normalizeTimerLocal(existing));
    }
  }
  await txDone(tx);
}

export async function replaceTimers(records) {
  const db = await openDb();
  const tx = db.transaction(TIMERS, "readwrite");
  const store = tx.objectStore(TIMERS);
  store.clear();
  const stamp = nowIso();
  const list = records.length ? records : [createDefaultTimerRecord()];
  for (const record of list) {
    store.put(
      normalizeTimerLocal({
        ...record,
        updatedAt: record.updatedAt || stamp,
        deletedAt: record.deletedAt ?? null,
      })
    );
  }
  await txDone(tx);
}

/** Last-write-wins merge helper (by updatedAt). */
export function pickNewer(local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  return String(remote.updatedAt) >= String(local.updatedAt) ? remote : local;
}

export function timerToSettingsMinutes(timer) {
  return {
    focus: Math.max(1, Math.round(Number(timer.focusSeconds || 1500) / 60)),
    shortBreak: Math.max(1, Math.round(Number(timer.shortBreakSeconds || 300) / 60)),
    longBreak: Math.max(1, Math.round(Number(timer.longBreakSeconds || 900) / 60)),
    sessionsUntilLong: Math.max(1, Number(timer.longBreakEvery) || 4),
  };
}

function normalizeLinks(links) {
  if (!Array.isArray(links)) return [];
  return links
    .map((l) => ({ title: String(l?.title || "").trim(), url: String(l?.url || "").trim() }))
    .filter((l) => l.url);
}

function normalizeScheduledLocal(row) {
  return {
    id: row.id || createId(),
    timerId: row.timerId || null,
    subject: row.subject || null,
    title: row.title || null,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    noteId: row.noteId || null,
    links: normalizeLinks(row.links),
    status: row.status || "planned",
    createdAt: row.createdAt || nowIso(),
    updatedAt: row.updatedAt || nowIso(),
    deletedAt: row.deletedAt ?? null,
  };
}

export async function getAllScheduled({ includeDeleted = false } = {}) {
  const db = await openDb();
  const tx = db.transaction(SCHEDULED, "readonly");
  const rows = (await requestToPromise(tx.objectStore(SCHEDULED).getAll())) || [];
  await txDone(tx);
  const list = rows.map(normalizeScheduledLocal).filter((r) => includeDeleted || !r.deletedAt);
  return list.sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)));
}

export async function putScheduled(record) {
  const db = await openDb();
  const next = normalizeScheduledLocal({ ...record, updatedAt: record.updatedAt || nowIso() });
  const tx = db.transaction(SCHEDULED, "readwrite");
  tx.objectStore(SCHEDULED).put(next);
  await txDone(tx);
  return next;
}

export async function deleteScheduled(id, { hard = false } = {}) {
  const db = await openDb();
  const tx = db.transaction(SCHEDULED, "readwrite");
  const store = tx.objectStore(SCHEDULED);
  if (hard) {
    store.delete(id);
  } else {
    const existing = await requestToPromise(store.get(id));
    if (existing) {
      existing.deletedAt = nowIso();
      existing.updatedAt = nowIso();
      store.put(normalizeScheduledLocal(existing));
    }
  }
  await txDone(tx);
}

/** Next upcoming planned block at or after `from`. */
export function pickNextScheduled(list, from = new Date()) {
  const t = from.getTime();
  return (list || [])
    .filter((s) => !s.deletedAt && s.status === "planned" && new Date(s.endsAt).getTime() > t)
    .sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)))[0] || null;
}

/** Planned block that contains `at` (due now). */
export function pickDueScheduled(list, at = new Date()) {
  const t = at.getTime();
  return (list || []).find(
    (s) =>
      !s.deletedAt &&
      s.status === "planned" &&
      new Date(s.startsAt).getTime() <= t &&
      new Date(s.endsAt).getTime() > t
  ) || null;
}
