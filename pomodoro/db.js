/** IndexedDB persistence for Pomodoro sessions + notes (local-first). */

const DB_NAME = "pomodoro-db";
const DB_VERSION = 2;
const SESSIONS = "sessions";
const NOTES = "notes";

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
 *   updatedAt: string,
 *   deletedAt: string | null,
 * }} SessionRecord
 * @typedef {{
 *   id: string,
 *   sessionId: string | null,
 *   title: string,
 *   body: string,
 *   links: NoteLink[],
 *   pinned: boolean,
 *   createdAt: string,
 *   updatedAt: string,
 *   deletedAt: string | null,
 * }} NoteRecord
 */

/** @type {Promise<IDBDatabase> | null} */
let dbPromise = null;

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

      if (!db.objectStoreNames.contains(SESSIONS)) {
        const store = db.createObjectStore(SESSIONS, { keyPath: "id" });
        store.createIndex("start", "start", { unique: false });
        store.createIndex("end", "end", { unique: false });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      } else if (event.oldVersion < 2 && tx) {
        const store = tx.objectStore(SESSIONS);
        if (!store.indexNames.contains("updatedAt")) {
          store.createIndex("updatedAt", "updatedAt", { unique: false });
        }
      }

      if (!db.objectStoreNames.contains(NOTES)) {
        const notes = db.createObjectStore(NOTES, { keyPath: "id" });
        notes.createIndex("updatedAt", "updatedAt", { unique: false });
        notes.createIndex("sessionId", "sessionId", { unique: false });
      }
    };
    req.onsuccess = async () => {
      const db = req.result;
      try {
        await migrateSessionShape(db);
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

/** Ensure v1 rows gain updatedAt/deletedAt. */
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

function normalizeSessionLocal(record) {
  return {
    ...record,
    updatedAt: record.updatedAt || nowIso(),
    deletedAt: record.deletedAt ?? null,
  };
}

function normalizeNoteLocal(record) {
  return {
    ...record,
    sessionId: record.sessionId || null,
    title: record.title || "",
    body: record.body || "",
    links: Array.isArray(record.links) ? record.links : [],
    pinned: Boolean(record.pinned),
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

function requestToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Last-write-wins merge helper (by updatedAt). */
export function pickNewer(local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  return String(remote.updatedAt) >= String(local.updatedAt) ? remote : local;
}
