/** IndexedDB persistence for Pomodoro sessions, notes, timers, and documents (local-first). */

import { t } from "./i18n.js";

const DB_NAME = "pomodoro-db";
const DB_VERSION = 9;
const SESSIONS = "sessions";
const NOTES = "notes";
const TIMERS = "timers";
const SCHEDULED = "scheduled";
const DOCUMENTS = "documents";
const NOTE_IMAGES = "noteImages";
const STUDY_PLANS = "studyPlans";
const STUDY_TOPICS = "studyTopics";
const STUDY_CYCLES = "studyCycles";
const STUDY_REVIEWS = "studyReviews";
const STORAGE_PLANS = "pomodoro.studyPlans.v1";
const STORAGE_TOPICS = "pomodoro.studyTopics.v1";
const STORAGE_CYCLES = "pomodoro.studyCycles.v1";
const STORAGE_REVIEWS = "pomodoro.studyReviews.v1";
const STORAGE_SCHEDULED = "pomodoro.scheduled.v1";
const STORAGE_DOCUMENTS = "pomodoro.documents.v1";
const SCHEDULED_STATUSES = new Set(["planned", "active", "done", "skipped", "cancelled"]);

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
 * @typedef {{
 *   id: string,
 *   quote: string,
 *   body: string,
 *   createdAt: string,
 *   updatedAt: string,
 * }} DocumentAnnotation
 * @typedef {{
 *   id: string,
 *   title: string,
 *   body: string,
 *   timerId: string | null,
 *   scheduledId: string | null,
 *   sessionId: string | null,
 *   filename: string | null,
 *   links: NoteLink[],
 *   annotations: DocumentAnnotation[],
 *   createdAt: string,
 *   updatedAt: string,
 *   deletedAt: string | null,
 * }} DocumentRecord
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
    req.onerror = () => reject(req.error || new Error(t("db.openFail")));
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

      if (!db.objectStoreNames.contains(DOCUMENTS)) {
        const documents = db.createObjectStore(DOCUMENTS, { keyPath: "id" });
        documents.createIndex("updatedAt", "updatedAt", { unique: false });
        documents.createIndex("timerId", "timerId", { unique: false });
        documents.createIndex("title", "title", { unique: false });
      }

      if (!db.objectStoreNames.contains(NOTE_IMAGES)) {
        db.createObjectStore(NOTE_IMAGES, { keyPath: "id" });
      }

      if (!db.objectStoreNames.contains(STUDY_PLANS)) {
        const plans = db.createObjectStore(STUDY_PLANS, { keyPath: "id" });
        plans.createIndex("updatedAt", "updatedAt", { unique: false });
      }

      if (!db.objectStoreNames.contains(STUDY_TOPICS)) {
        const topics = db.createObjectStore(STUDY_TOPICS, { keyPath: "id" });
        topics.createIndex("updatedAt", "updatedAt", { unique: false });
        topics.createIndex("planId", "planId", { unique: false });
      }

      if (!db.objectStoreNames.contains(STUDY_CYCLES)) {
        const cycles = db.createObjectStore(STUDY_CYCLES, { keyPath: "id" });
        cycles.createIndex("updatedAt", "updatedAt", { unique: false });
        cycles.createIndex("planId", "planId", { unique: false });
      }

      if (!db.objectStoreNames.contains(STUDY_REVIEWS)) {
        const reviews = db.createObjectStore(STUDY_REVIEWS, { keyPath: "id" });
        reviews.createIndex("updatedAt", "updatedAt", { unique: false });
        reviews.createIndex("topicId", "topicId", { unique: false });
        reviews.createIndex("dueDay", "dueDay", { unique: false });
      }
    };
    req.onsuccess = async () => {
      const db = req.result;
      try {
        await migrateSessionShape(db);
        await migrateNotesShape(db);
        await migrateDocumentsShape(db);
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
    tx.onerror = () => reject(tx.error || new Error(t("db.txFail")));
    tx.onabort = () => reject(tx.error || new Error(t("db.txAbort")));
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
    topicId: record.topicId || record.topic_id || null,
    updatedAt: record.updatedAt || nowIso(),
    deletedAt: record.deletedAt ?? null,
  };
}

function normalizeNoteLocal(record) {
  return {
    ...record,
    sessionId: record.sessionId || null,
    timerId: record.timerId || null,
    topicId: record.topicId || record.topic_id || null,
    title: record.title || "",
    body: record.body || "",
    links: Array.isArray(record.links) ? record.links : [],
    pinned: Boolean(record.pinned),
    sortOrder: Number.isFinite(Number(record.sortOrder)) ? Number(record.sortOrder) : 0,
    createdAt: record.createdAt || nowIso(),
    updatedAt: record.updatedAt || nowIso(),
    deletedAt: record.deletedAt ?? null,
  };
}

function normalizeAnnotation(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = String(raw.id || "").trim();
  if (!id) return null;
  return {
    id,
    quote: String(raw.quote || "").slice(0, 2000),
    body: String(raw.body || "").slice(0, 4000),
    createdAt: raw.createdAt || nowIso(),
    updatedAt: raw.updatedAt || nowIso(),
  };
}

function normalizeDocumentLocal(record) {
  const annotations = Array.isArray(record?.annotations)
    ? record.annotations.map(normalizeAnnotation).filter(Boolean)
    : [];
  return {
    id: record?.id || createId(),
    title: String(record?.title || "Documento").trim().slice(0, 200) || "Documento",
    body: String(record?.body || ""),
    timerId: record?.timerId || record?.timer_id || null,
    topicId: record?.topicId || record?.topic_id || null,
    scheduledId: record?.scheduledId || record?.scheduled_id || null,
    sessionId: record?.sessionId || record?.session_id || null,
    filename: record?.filename != null ? String(record.filename).slice(0, 240) : null,
    links: normalizeLinks(record?.links),
    annotations,
    pinned: Boolean(record?.pinned),
    sortOrder: Number.isFinite(Number(record?.sortOrder)) ? Number(record.sortOrder) : 0,
    createdAt: record?.createdAt || record?.created_at || nowIso(),
    updatedAt: record?.updatedAt || record?.updated_at || nowIso(),
    deletedAt: record?.deletedAt ?? record?.deleted_at ?? null,
  };
}

async function migrateDocumentsShape(db) {
  if (!db.objectStoreNames.contains(DOCUMENTS)) return;
  await new Promise((resolve, reject) => {
    const tx = db.transaction(DOCUMENTS, "readwrite");
    const store = tx.objectStore(DOCUMENTS);
    const req = store.getAll();
    req.onsuccess = () => {
      for (const row of req.result || []) {
        store.put(normalizeDocumentLocal(row));
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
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
        const order = (a.sortOrder || 0) - (b.sortOrder || 0);
        if (order) return order;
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
export function normalizeTimerNameKey(name) {
  return String(name || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

/**
 * Keep one active timer per normalized name; prefer earliest createdAt then lower sortOrder.
 * Returns { kept, duplicates } where duplicates should be soft-deleted.
 */
export function partitionDuplicateTimers(timers) {
  const kept = [];
  const duplicates = [];
  const byKey = new Map();
  for (const timer of timers || []) {
    if (timer?.deletedAt || timer?.archived) {
      kept.push(timer);
      continue;
    }
    const key = normalizeTimerNameKey(timer.name || timer.subject);
    if (!key) {
      kept.push(timer);
      continue;
    }
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, timer);
      continue;
    }
    const score = (row) => {
      const label = String(row.name || row.subject || "");
      // Prefer accented / longer labels, then earlier creation.
      return [
        -label.length,
        -/[\u00C0-\u024F]/.test(label),
        String(row.createdAt || ""),
        row.sortOrder ?? 0,
      ];
    };
    const a = score(prev);
    const b = score(timer);
    let preferPrev = true;
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] < b[i]) {
        preferPrev = true;
        break;
      }
      if (a[i] > b[i]) {
        preferPrev = false;
        break;
      }
    }
    if (preferPrev) duplicates.push(timer);
    else {
      duplicates.push(prev);
      byKey.set(key, timer);
    }
  }
  for (const timer of byKey.values()) kept.push(timer);
  kept.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || String(a.name).localeCompare(String(b.name)));
  return { kept, duplicates };
}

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

/** Soft-delete name duplicates; returns the deduped active list. */
export async function dedupeTimersByName(timers) {
  const { kept, duplicates } = partitionDuplicateTimers(timers);
  if (!duplicates.length) return kept.filter((t) => !t.deletedAt && !t.archived);
  const stamp = nowIso();
  await putTimers(
    duplicates.map((row) => ({
      ...row,
      deletedAt: row.deletedAt || stamp,
      updatedAt: stamp,
    }))
  );
  return kept.filter((t) => !t.deletedAt && !t.archived);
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

function normalizeScheduledLocal(record) {
  const status = SCHEDULED_STATUSES.has(record?.status) ? record.status : "planned";
  const startsAt = record?.startsAt || record?.starts_at || nowIso();
  let endsAt = record?.endsAt || record?.ends_at || startsAt;
  if (String(endsAt) <= String(startsAt)) {
    endsAt = new Date(new Date(startsAt).getTime() + 25 * 60000).toISOString();
  }
  return {
    id: record?.id || createId(),
    timerId: record?.timerId || record?.timer_id || null,
    subject:
      record?.subject != null && String(record.subject).trim()
        ? String(record.subject).trim().slice(0, 80)
        : null,
    title: String(record?.title || "").trim().slice(0, 160) || null,
    startsAt,
    endsAt,
    noteId: record?.noteId || record?.note_id || null,
    links: normalizeLinks(record?.links),
    status,
    createdAt: record?.createdAt || record?.created_at || nowIso(),
    updatedAt: record?.updatedAt || record?.updated_at || nowIso(),
    deletedAt: record?.deletedAt ?? record?.deleted_at ?? null,
  };
}

function readScheduledFallback() {
  try {
    const raw = localStorage.getItem(STORAGE_SCHEDULED);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalizeScheduledLocal) : [];
  } catch {
    return [];
  }
}

function writeScheduledFallback(rows) {
  try {
    localStorage.setItem(STORAGE_SCHEDULED, JSON.stringify(rows.map(normalizeScheduledLocal)));
  } catch {
    /* quota or private mode */
  }
}

async function readAllScheduledRaw() {
  try {
    const db = await openDb();
    if (!db.objectStoreNames.contains(SCHEDULED)) throw new Error("scheduled store missing");
    const tx = db.transaction(SCHEDULED, "readonly");
    const rows = await requestToPromise(tx.objectStore(SCHEDULED).getAll());
    const normalized = (rows || []).map(normalizeScheduledLocal);
    writeScheduledFallback(normalized);
    return normalized;
  } catch {
    return readScheduledFallback();
  }
}

async function writeScheduledRows(rows, { replace = false } = {}) {
  const normalized = rows.map(normalizeScheduledLocal);
  try {
    const db = await openDb();
    if (!db.objectStoreNames.contains(SCHEDULED)) throw new Error("scheduled store missing");
    const tx = db.transaction(SCHEDULED, "readwrite");
    const store = tx.objectStore(SCHEDULED);
    if (replace) store.clear();
    for (const row of normalized) store.put(row);
    await txDone(tx);
    const all = await readAllScheduledRaw();
    writeScheduledFallback(all);
    return normalized;
  } catch {
    const current = replace ? [] : readScheduledFallback();
    const map = new Map(current.map((row) => [row.id, row]));
    for (const row of normalized) map.set(row.id, row);
    const next = [...map.values()];
    writeScheduledFallback(next);
    return normalized;
  }
}

export async function getAllScheduled({ includeDeleted = false } = {}) {
  let rows = await readAllScheduledRaw();
  if (!includeDeleted) rows = rows.filter((row) => !row.deletedAt);
  return rows.sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)));
}

export const getAllScheduledSessions = getAllScheduled;

export async function getScheduledSession(id) {
  const rows = await readAllScheduledRaw();
  const row = rows.find((item) => item.id === id);
  return row ? normalizeScheduledLocal(row) : null;
}

export async function putScheduled(record) {
  const existing = record?.id ? await getScheduledSession(record.id) : null;
  const next = normalizeScheduledLocal({
    ...existing,
    ...record,
    id: record?.id || existing?.id || createId(),
    createdAt: existing?.createdAt || record?.createdAt || nowIso(),
    updatedAt: record?.updatedAt || nowIso(),
  });
  await writeScheduledRows([next]);
  return next;
}

export const putScheduledSession = putScheduled;

export async function putScheduledSessions(records) {
  await writeScheduledRows(records || []);
}

export async function replaceScheduled(records) {
  await writeScheduledRows(records || [], { replace: true });
}

export async function deleteScheduled(id, { hard = false } = {}) {
  if (hard) {
    try {
      const db = await openDb();
      if (db.objectStoreNames.contains(SCHEDULED)) {
        const tx = db.transaction(SCHEDULED, "readwrite");
        tx.objectStore(SCHEDULED).delete(id);
        await txDone(tx);
      }
    } catch {
      /* fallback below */
    }
    writeScheduledFallback(readScheduledFallback().filter((row) => row.id !== id));
    return;
  }
  const existing = await getScheduledSession(id);
  if (!existing) return;
  await putScheduled({
    ...existing,
    deletedAt: nowIso(),
    updatedAt: nowIso(),
  });
}

export const deleteScheduledSession = deleteScheduled;

/** Blocks overlapping [start, end). */
export async function listScheduledForRange(range) {
  const start = new Date(range.start);
  const end = new Date(range.end);
  const rows = await getAllScheduled({ includeDeleted: Boolean(range.includeDeleted) });
  return rows.filter((row) => {
    if (row.status === "cancelled" && !range.includeDeleted) return false;
    const rowStart = new Date(row.startsAt);
    const rowEnd = new Date(row.endsAt);
    return rowEnd > start && rowStart < end;
  });
}

function isOpenScheduled(row) {
  return !row.deletedAt && (row.status === "planned" || row.status === "active");
}

export async function getNextScheduled(now = new Date()) {
  const stamp = now instanceof Date ? now : new Date(now);
  const rows = await getAllScheduled();
  const upcoming = rows
    .filter((row) => isOpenScheduled(row) && new Date(row.endsAt) > stamp)
    .sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)));
  return upcoming.find((row) => new Date(row.startsAt) >= stamp) || upcoming[0] || null;
}

export async function getCurrentDueScheduled(now = new Date()) {
  const stamp = now instanceof Date ? now : new Date(now);
  const rows = await getAllScheduled();
  const due = rows
    .filter((row) => {
      if (!isOpenScheduled(row)) return false;
      const start = new Date(row.startsAt);
      const end = new Date(row.endsAt);
      return start <= stamp && stamp < end;
    })
    .sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)));
  return due[0] || null;
}

/** Next upcoming planned block at or after `from` (in-memory helper). */
export function pickNextScheduled(list, from = new Date()) {
  const t = from.getTime();
  return (
    (list || [])
      .filter((s) => !s.deletedAt && s.status === "planned" && new Date(s.endsAt).getTime() > t)
      .sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)))[0] || null
  );
}

/** Planned block that contains `at` (due now). */
export function pickDueScheduled(list, at = new Date()) {
  const t = at.getTime();
  return (
    (list || []).find(
      (s) =>
        !s.deletedAt &&
        s.status === "planned" &&
        new Date(s.startsAt).getTime() <= t &&
        new Date(s.endsAt).getTime() > t
    ) || null
  );
}

function readDocumentsFallback() {
  try {
    const raw = localStorage.getItem(STORAGE_DOCUMENTS);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalizeDocumentLocal) : [];
  } catch {
    return [];
  }
}

function writeDocumentsFallback(rows) {
  try {
    localStorage.setItem(STORAGE_DOCUMENTS, JSON.stringify(rows.map(normalizeDocumentLocal)));
  } catch {
    /* ignore */
  }
}

async function readAllDocumentsRaw() {
  try {
    const db = await openDb();
    if (!db.objectStoreNames.contains(DOCUMENTS)) throw new Error("documents store missing");
    const tx = db.transaction(DOCUMENTS, "readonly");
    const rows = await requestToPromise(tx.objectStore(DOCUMENTS).getAll());
    const normalized = (rows || []).map(normalizeDocumentLocal);
    writeDocumentsFallback(normalized);
    return normalized;
  } catch {
    return readDocumentsFallback();
  }
}

async function writeDocumentRows(rows, { replace = false } = {}) {
  const normalized = rows.map(normalizeDocumentLocal);
  try {
    const db = await openDb();
    if (!db.objectStoreNames.contains(DOCUMENTS)) throw new Error("documents store missing");
    const tx = db.transaction(DOCUMENTS, "readwrite");
    const store = tx.objectStore(DOCUMENTS);
    if (replace) store.clear();
    for (const row of normalized) store.put(row);
    await txDone(tx);
    writeDocumentsFallback(await readAllDocumentsRaw());
    return normalized;
  } catch {
    const current = replace ? [] : readDocumentsFallback();
    const map = new Map(current.map((row) => [row.id, row]));
    for (const row of normalized) map.set(row.id, row);
    const next = [...map.values()];
    writeDocumentsFallback(next);
    return normalized;
  }
}

/** @param {{ includeDeleted?: boolean }} [opts] */
export async function getAllDocuments(opts = {}) {
  let rows = await readAllDocumentsRaw();
  if (!opts.includeDeleted) rows = rows.filter((row) => !row.deletedAt);
  return rows.sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    const order = (a.sortOrder || 0) - (b.sortOrder || 0);
    if (order) return order;
    return String(b.updatedAt).localeCompare(String(a.updatedAt));
  });
}

export async function getDocument(id) {
  const rows = await readAllDocumentsRaw();
  const row = rows.find((item) => item.id === id);
  return row ? normalizeDocumentLocal(row) : null;
}

export async function putDocument(record) {
  const existing = record?.id ? await getDocument(record.id) : null;
  const next = normalizeDocumentLocal({
    ...existing,
    ...record,
    id: record?.id || existing?.id || createId(),
    createdAt: existing?.createdAt || record?.createdAt || nowIso(),
    updatedAt: record?.updatedAt || nowIso(),
  });
  await writeDocumentRows([next]);
  return next;
}

export async function putDocuments(records) {
  await writeDocumentRows(records || []);
}

export async function deleteDocument(id, { hard = false } = {}) {
  if (hard) {
    try {
      const db = await openDb();
      if (db.objectStoreNames.contains(DOCUMENTS)) {
        const tx = db.transaction(DOCUMENTS, "readwrite");
        tx.objectStore(DOCUMENTS).delete(id);
        await txDone(tx);
      }
    } catch {
      /* fallback */
    }
    writeDocumentsFallback(readDocumentsFallback().filter((row) => row.id !== id));
    return;
  }
  const existing = await getDocument(id);
  if (!existing) return;
  await putDocument({ ...existing, deletedAt: nowIso(), updatedAt: nowIso() });
}

export async function replaceDocuments(records) {
  await writeDocumentRows(records || [], { replace: true });
}

/**
 * Local (signed-out) note/document image blobs.
 * @typedef {{ id: string, blob: Blob, mime: string, createdAt: string }} NoteImageRecord
 */

export async function putNoteImage(record) {
  const db = await openDb();
  if (!db.objectStoreNames.contains(NOTE_IMAGES)) {
    throw new Error("noteImages store missing");
  }
  const tx = db.transaction(NOTE_IMAGES, "readwrite");
  tx.objectStore(NOTE_IMAGES).put(record);
  await txDone(tx);
}

export async function getNoteImage(id) {
  const db = await openDb();
  if (!db.objectStoreNames.contains(NOTE_IMAGES)) return null;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(NOTE_IMAGES, "readonly");
    const req = tx.objectStore(NOTE_IMAGES).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error(t("images.errorLocal")));
  });
}

export async function deleteNoteImage(id) {
  const db = await openDb();
  if (!db.objectStoreNames.contains(NOTE_IMAGES)) return;
  const tx = db.transaction(NOTE_IMAGES, "readwrite");
  tx.objectStore(NOTE_IMAGES).delete(id);
  await txDone(tx);
}

function normalizePlanLocal(record) {
  return {
    id: record?.id || createId(),
    name: String(record?.name || "Plano").trim().slice(0, 120) || "Plano",
    createdAt: record?.createdAt || record?.created_at || nowIso(),
    updatedAt: record?.updatedAt || record?.updated_at || nowIso(),
    deletedAt: record?.deletedAt ?? record?.deleted_at ?? null,
  };
}

function normalizeTopicLocal(record) {
  const status = ["unseen", "studied", "reviewed", "mastered"].includes(record?.status)
    ? record.status
    : "unseen";
  return {
    id: record?.id || createId(),
    planId: record?.planId || record?.plan_id || null,
    parentId: record?.parentId || record?.parent_id || null,
    title: String(record?.title || "Tópico").trim().slice(0, 180) || "Tópico",
    status,
    level: Math.max(0, Math.min(2, Number(record?.level) || 0)),
    sortOrder: Number.isFinite(Number(record?.sortOrder ?? record?.sort_order))
      ? Number(record.sortOrder ?? record.sort_order)
      : 0,
    timerId: record?.timerId || record?.timer_id || null,
    createdAt: record?.createdAt || record?.created_at || nowIso(),
    updatedAt: record?.updatedAt || record?.updated_at || nowIso(),
    deletedAt: record?.deletedAt ?? record?.deleted_at ?? null,
  };
}

function normalizeCycleItem(item, index) {
  return {
    id: item?.id || item?.subjectId || createId(),
    subjectId: item?.subjectId || item?.subject_id || item?.id || null,
    title: String(item?.title || "Matéria").trim().slice(0, 180) || "Matéria",
    weight: Number(item?.weight) > 0 ? Number(item.weight) : 1,
    difficulty: Math.max(1, Math.min(5, Math.round(Number(item?.difficulty) || 3))),
    minutes: Math.max(15, Math.round(Number(item?.minutes) || 50)),
    doneMinutes: Math.max(0, Math.round(Number(item?.doneMinutes ?? item?.done_minutes) || 0)),
    order: Number.isFinite(Number(item?.order)) ? Number(item.order) : index,
  };
}

function normalizeCycleLocal(record) {
  const items = Array.isArray(record?.items) ? record.items.map(normalizeCycleItem) : [];
  const cursor = Math.max(0, Math.min(Math.max(0, items.length - 1), Math.round(Number(record?.cursor) || 0)));
  return {
    id: record?.id || createId(),
    planId: record?.planId || record?.plan_id || null,
    cursor: items.length ? cursor : 0,
    lap: Math.max(1, Math.round(Number(record?.lap) || 1)),
    items,
    createdAt: record?.createdAt || record?.created_at || nowIso(),
    updatedAt: record?.updatedAt || record?.updated_at || nowIso(),
    deletedAt: record?.deletedAt ?? record?.deleted_at ?? null,
  };
}

export async function getAllStudyCycles({ includeDeleted = false, planId = null } = {}) {
  let rows = await readStoreRows(STUDY_CYCLES, STORAGE_CYCLES, normalizeCycleLocal);
  if (!includeDeleted) rows = rows.filter((row) => !row.deletedAt);
  if (planId) rows = rows.filter((row) => row.planId === planId);
  return rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export async function putStudyCycle(record) {
  const existing = record?.id
    ? (await getAllStudyCycles({ includeDeleted: true })).find((row) => row.id === record.id)
    : null;
  const next = normalizeCycleLocal({
    ...existing,
    ...record,
    id: record?.id || existing?.id || createId(),
    createdAt: existing?.createdAt || record?.createdAt || nowIso(),
    updatedAt: record?.updatedAt || nowIso(),
  });
  await writeStoreRows(STUDY_CYCLES, STORAGE_CYCLES, normalizeCycleLocal, [next]);
  return next;
}

export async function replaceStudyCycles(records) {
  await writeStoreRows(STUDY_CYCLES, STORAGE_CYCLES, normalizeCycleLocal, records || [], { replace: true });
}

function normalizeReviewLocal(record) {
  const status = record?.status === "done" ? "done" : "pending";
  return {
    id: record?.id || createId(),
    topicId: record?.topicId || record?.topic_id || null,
    dueDay: String(record?.dueDay || record?.due_day || "").slice(0, 10),
    intervalDays: Math.max(1, Math.round(Number(record?.intervalDays ?? record?.interval_days) || 1)),
    step: Math.max(0, Math.round(Number(record?.step) || 0)),
    ease: Number(record?.ease) > 0 ? Number(record.ease) : 2.5,
    status,
    grade: record?.grade || null,
    createdAt: record?.createdAt || record?.created_at || nowIso(),
    updatedAt: record?.updatedAt || record?.updated_at || nowIso(),
    deletedAt: record?.deletedAt ?? record?.deleted_at ?? null,
  };
}

export async function getAllStudyReviews({ includeDeleted = false } = {}) {
  let rows = await readStoreRows(STUDY_REVIEWS, STORAGE_REVIEWS, normalizeReviewLocal);
  if (!includeDeleted) rows = rows.filter((row) => !row.deletedAt);
  return rows.sort((a, b) => String(a.dueDay).localeCompare(String(b.dueDay)));
}

export async function putStudyReview(record) {
  const existing = record?.id
    ? (await getAllStudyReviews({ includeDeleted: true })).find((row) => row.id === record.id)
    : null;
  const next = normalizeReviewLocal({
    ...existing,
    ...record,
    id: record?.id || existing?.id || createId(),
    createdAt: existing?.createdAt || record?.createdAt || nowIso(),
    updatedAt: record?.updatedAt || nowIso(),
  });
  await writeStoreRows(STUDY_REVIEWS, STORAGE_REVIEWS, normalizeReviewLocal, [next]);
  return next;
}

export async function putStudyReviews(records) {
  await writeStoreRows(STUDY_REVIEWS, STORAGE_REVIEWS, normalizeReviewLocal, records || []);
}

export async function replaceStudyReviews(records) {
  await writeStoreRows(STUDY_REVIEWS, STORAGE_REVIEWS, normalizeReviewLocal, records || [], { replace: true });
}

function readJsonFallback(key, normalize) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalize) : [];
  } catch {
    return [];
  }
}

function writeJsonFallback(key, rows, normalize) {
  try {
    localStorage.setItem(key, JSON.stringify(rows.map(normalize)));
  } catch {
    /* ignore */
  }
}

async function readStoreRows(storeName, fallbackKey, normalize) {
  try {
    const db = await openDb();
    if (!db.objectStoreNames.contains(storeName)) throw new Error("store missing");
    const tx = db.transaction(storeName, "readonly");
    const rows = await requestToPromise(tx.objectStore(storeName).getAll());
    const normalized = (rows || []).map(normalize);
    writeJsonFallback(fallbackKey, normalized, normalize);
    return normalized;
  } catch {
    return readJsonFallback(fallbackKey, normalize);
  }
}

async function writeStoreRows(storeName, fallbackKey, normalize, rows, { replace = false } = {}) {
  const normalized = rows.map(normalize);
  try {
    const db = await openDb();
    if (!db.objectStoreNames.contains(storeName)) throw new Error("store missing");
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    if (replace) store.clear();
    for (const row of normalized) store.put(row);
    await txDone(tx);
    writeJsonFallback(fallbackKey, await readStoreRows(storeName, fallbackKey, normalize), normalize);
    return normalized;
  } catch {
    const current = replace ? [] : readJsonFallback(fallbackKey, normalize);
    const map = new Map(current.map((row) => [row.id, row]));
    for (const row of normalized) map.set(row.id, row);
    writeJsonFallback(fallbackKey, [...map.values()], normalize);
    return normalized;
  }
}

export async function getAllStudyPlans({ includeDeleted = false } = {}) {
  let rows = await readStoreRows(STUDY_PLANS, STORAGE_PLANS, normalizePlanLocal);
  if (!includeDeleted) rows = rows.filter((row) => !row.deletedAt);
  return rows.sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

export async function putStudyPlan(record) {
  const existing = record?.id
    ? (await getAllStudyPlans({ includeDeleted: true })).find((row) => row.id === record.id)
    : null;
  const next = normalizePlanLocal({
    ...existing,
    ...record,
    id: record?.id || existing?.id || createId(),
    createdAt: existing?.createdAt || record?.createdAt || nowIso(),
    updatedAt: record?.updatedAt || nowIso(),
  });
  await writeStoreRows(STUDY_PLANS, STORAGE_PLANS, normalizePlanLocal, [next]);
  return next;
}

export async function putStudyPlans(records) {
  await writeStoreRows(STUDY_PLANS, STORAGE_PLANS, normalizePlanLocal, records || []);
}

export async function getAllStudyTopics({ includeDeleted = false, planId = null } = {}) {
  let rows = await readStoreRows(STUDY_TOPICS, STORAGE_TOPICS, normalizeTopicLocal);
  if (!includeDeleted) rows = rows.filter((row) => !row.deletedAt);
  if (planId) rows = rows.filter((row) => row.planId === planId);
  return rows.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || String(a.title).localeCompare(String(b.title)));
}

export async function putStudyTopic(record) {
  const existing = record?.id
    ? (await getAllStudyTopics({ includeDeleted: true })).find((row) => row.id === record.id)
    : null;
  const next = normalizeTopicLocal({
    ...existing,
    ...record,
    id: record?.id || existing?.id || createId(),
    createdAt: existing?.createdAt || record?.createdAt || nowIso(),
    updatedAt: record?.updatedAt || nowIso(),
  });
  await writeStoreRows(STUDY_TOPICS, STORAGE_TOPICS, normalizeTopicLocal, [next]);
  return next;
}

export async function putStudyTopics(records) {
  await writeStoreRows(STUDY_TOPICS, STORAGE_TOPICS, normalizeTopicLocal, records || []);
}

export async function replaceStudyPlans(records) {
  await writeStoreRows(STUDY_PLANS, STORAGE_PLANS, normalizePlanLocal, records || [], { replace: true });
}

export async function replaceStudyTopics(records) {
  await writeStoreRows(STUDY_TOPICS, STORAGE_TOPICS, normalizeTopicLocal, records || [], { replace: true });
}

export async function clearDocuments({ hard = false } = {}) {
  if (hard) {
    await writeDocumentRows([], { replace: true });
    return;
  }
  const rows = await getAllDocuments({ includeDeleted: true });
  const stamp = nowIso();
  await writeDocumentRows(
    rows.map((row) => (row.deletedAt ? row : { ...row, deletedAt: stamp, updatedAt: stamp }))
  );
}
