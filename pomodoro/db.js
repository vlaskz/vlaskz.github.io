/** IndexedDB persistence for Pomodoro session logs. */

const DB_NAME = "pomodoro-db";
const DB_VERSION = 1;
const STORE = "sessions";

/**
 * @typedef {'foco' | 'pausa_curta' | 'pausa_longa'} SessionType
 * @typedef {'concluida' | 'pulada' | 'interrompida'} SessionStatus
 * @typedef {{
 *   id: string,
 *   type: SessionType,
 *   start: string,
 *   end: string,
 *   plannedDurationMs: number,
 *   actualDurationMs: number,
 *   status: SessionStatus,
 *   label: string | null,
 * }} SessionRecord
 */

/** @type {Promise<IDBDatabase> | null} */
let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error || new Error("Falha ao abrir o banco local."));
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("start", "start", { unique: false });
        store.createIndex("end", "end", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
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

/** @returns {Promise<SessionRecord[]>} */
export async function getAllSessions() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => {
      const rows = /** @type {SessionRecord[]} */ (req.result || []);
      rows.sort((a, b) => String(b.start).localeCompare(String(a.start)));
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

/** @param {SessionRecord} record */
export async function putSession(record) {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).put(record);
  await txDone(tx);
}

/** @param {SessionRecord[]} records */
export async function putSessions(records) {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  const store = tx.objectStore(STORE);
  for (const record of records) store.put(record);
  await txDone(tx);
}

/** @param {string} id */
export async function deleteSession(id) {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(id);
  await txDone(tx);
}

export async function clearSessions() {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).clear();
  await txDone(tx);
}

/** Replace entire session store with the given records. */
export async function replaceSessions(records) {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  const store = tx.objectStore(STORE);
  store.clear();
  for (const record of records) store.put(record);
  await txDone(tx);
}

export function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
