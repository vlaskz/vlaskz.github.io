/** Export / import for Pomodoro sessions + notes + timers (JSON + CSV). */

import { normalizeLinks } from "./markdown.js";
import { createDefaultTimerRecord, TIMER_COLORS } from "./db.js";

export const SCHEMA_VERSION = 3;
export const CSV_DELIMITER = ";";
export const CSV_COLUMNS = [
  "id",
  "type",
  "start",
  "end",
  "plannedDurationMs",
  "actualDurationMs",
  "status",
  "label",
  "timerId",
  "subject",
  "updatedAt",
  "deletedAt",
];

export const NOTE_CSV_COLUMNS = [
  "id",
  "sessionId",
  "timerId",
  "title",
  "body",
  "links",
  "pinned",
  "createdAt",
  "updatedAt",
  "deletedAt",
];

export const TIMER_CSV_COLUMNS = [
  "id",
  "name",
  "subject",
  "color",
  "icon",
  "focusSeconds",
  "shortBreakSeconds",
  "longBreakSeconds",
  "longBreakEvery",
  "sortOrder",
  "archived",
  "createdAt",
  "updatedAt",
  "deletedAt",
];

const TYPE_VALUES = new Set(["foco", "pausa_curta", "pausa_longa"]);
const STATUS_VALUES = new Set(["concluida", "pulada", "interrompida"]);

/**
 * @typedef {import('./db.js').SessionRecord} SessionRecord
 * @typedef {import('./db.js').NoteRecord} NoteRecord
 * @typedef {import('./db.js').TimerRecord} TimerRecord
 */

function normalizeIso(value) {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function normalizeSession(raw) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Registro inválido: esperado um objeto de sessão.");
  }
  const row = /** @type {Record<string, unknown>} */ (raw);
  const id = typeof row.id === "string" && row.id.trim() ? row.id.trim() : null;
  if (!id) throw new Error("Registro sem id válido.");

  const type = typeof row.type === "string" ? row.type.trim() : "";
  if (!TYPE_VALUES.has(type)) {
    throw new Error(`Tipo inválido em "${id}": use foco, pausa_curta ou pausa_longa.`);
  }

  const status = typeof row.status === "string" ? row.status.trim() : "";
  if (!STATUS_VALUES.has(status)) {
    throw new Error(`Status inválido em "${id}": use concluida, pulada ou interrompida.`);
  }

  const start = normalizeIso(/** @type {string} */ (row.start));
  const end = normalizeIso(/** @type {string} */ (row.end));
  if (!start || !end) {
    throw new Error(`Datas inválidas em "${id}". Use ISO 8601.`);
  }

  const plannedDurationMs = Number(row.plannedDurationMs);
  const actualDurationMs = Number(row.actualDurationMs);
  if (!Number.isFinite(plannedDurationMs) || plannedDurationMs < 0) {
    throw new Error(`Duração planejada inválida em "${id}".`);
  }
  if (!Number.isFinite(actualDurationMs) || actualDurationMs < 0) {
    throw new Error(`Duração real inválida em "${id}".`);
  }

  let label = null;
  if (row.label != null && String(row.label).trim() !== "") {
    label = String(row.label).trim().slice(0, 120);
  }

  const updatedAt = normalizeIso(/** @type {string} */ (row.updatedAt)) || end;
  const deletedAt = normalizeIso(/** @type {string} */ (row.deletedAt));
  let timerId = null;
  if (row.timerId != null && String(row.timerId).trim() !== "") {
    timerId = String(row.timerId).trim();
  }
  let subject = null;
  if (row.subject != null && String(row.subject).trim() !== "") {
    subject = String(row.subject).trim().slice(0, 80);
  }

  return {
    id,
    type: /** @type {SessionRecord['type']} */ (type),
    start,
    end,
    plannedDurationMs: Math.round(plannedDurationMs),
    actualDurationMs: Math.round(actualDurationMs),
    status: /** @type {SessionRecord['status']} */ (status),
    label,
    timerId,
    subject,
    updatedAt,
    deletedAt,
  };
}

export function normalizeNote(raw) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Nota inválida: esperado um objeto.");
  }
  const row = /** @type {Record<string, unknown>} */ (raw);
  const id = typeof row.id === "string" && row.id.trim() ? row.id.trim() : null;
  if (!id) throw new Error("Nota sem id válido.");

  const title = String(row.title || "").trim().slice(0, 160);
  const body = String(row.body || "");
  let sessionId = null;
  if (row.sessionId != null && String(row.sessionId).trim() !== "") {
    sessionId = String(row.sessionId).trim();
  }
  let timerId = null;
  if (row.timerId != null && String(row.timerId).trim() !== "") {
    timerId = String(row.timerId).trim();
  }

  let links = [];
  if (typeof row.links === "string" && row.links.trim()) {
    try {
      links = normalizeLinks(JSON.parse(row.links));
    } catch {
      throw new Error(`Links inválidos na nota "${id}".`);
    }
  } else {
    links = normalizeLinks(row.links);
  }

  const createdAt = normalizeIso(/** @type {string} */ (row.createdAt)) || new Date().toISOString();
  const updatedAt = normalizeIso(/** @type {string} */ (row.updatedAt)) || createdAt;
  const deletedAt = normalizeIso(/** @type {string} */ (row.deletedAt));
  const pinned = row.pinned === true || row.pinned === "true" || row.pinned === 1 || row.pinned === "1";

  return {
    id,
    sessionId,
    timerId,
    title,
    body,
    links,
    pinned,
    createdAt,
    updatedAt,
    deletedAt,
  };
}

export function normalizeTimer(raw) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Timer inválido: esperado um objeto.");
  }
  const row = /** @type {Record<string, unknown>} */ (raw);
  const id = typeof row.id === "string" && row.id.trim() ? row.id.trim() : null;
  if (!id) throw new Error("Timer sem id válido.");
  const name = String(row.name || "Timer").trim().slice(0, 80) || "Timer";
  const subject =
    row.subject != null && String(row.subject).trim() !== ""
      ? String(row.subject).trim().slice(0, 80)
      : null;
  const createdAt = normalizeIso(/** @type {string} */ (row.createdAt)) || new Date().toISOString();
  const updatedAt = normalizeIso(/** @type {string} */ (row.updatedAt)) || createdAt;
  const deletedAt = normalizeIso(/** @type {string} */ (row.deletedAt));
  return {
    id,
    name,
    subject,
    color: String(row.color || TIMER_COLORS[0]),
    icon: String(row.icon || "circle"),
    focusSeconds: Math.max(60, Math.round(Number(row.focusSeconds) || 1500)),
    shortBreakSeconds: Math.max(60, Math.round(Number(row.shortBreakSeconds) || 300)),
    longBreakSeconds: Math.max(60, Math.round(Number(row.longBreakSeconds) || 900)),
    longBreakEvery: Math.max(1, Math.round(Number(row.longBreakEvery) || 4)),
    settings: row.settings && typeof row.settings === "object" ? row.settings : {},
    sortOrder: Number.isFinite(Number(row.sortOrder)) ? Number(row.sortOrder) : 0,
    archived: row.archived === true || row.archived === "true" || row.archived === 1 || row.archived === "1",
    createdAt,
    updatedAt,
    deletedAt,
  };
}

/**
 * @param {SessionRecord[]} sessions
 * @param {{ settings?: object | null, includeSettings?: boolean, notes?: NoteRecord[], timers?: TimerRecord[] }} [opts]
 */
export function buildExportPayload(sessions, opts = {}) {
  /** @type {Record<string, unknown>} */
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    delimiterNote:
      "CSV exports use UTF-8 with BOM and semicolon (;) separators for Excel compatibility in pt-BR locales. Notes/timers CSV are separate files.",
    sessions,
    notes: opts.notes || [],
    timers: opts.timers || [],
  };
  if (opts.includeSettings && opts.settings) {
    payload.settings = opts.settings;
  }
  return payload;
}

function escapeCsv(value) {
  const text = value == null ? "" : String(value);
  if (/[";\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** @param {SessionRecord[]} sessions */
export function sessionsToCsv(sessions) {
  const lines = [CSV_COLUMNS.join(CSV_DELIMITER)];
  for (const s of sessions) {
    lines.push(
      [
        s.id,
        s.type,
        s.start,
        s.end,
        s.plannedDurationMs,
        s.actualDurationMs,
        s.status,
        s.label ?? "",
        s.timerId ?? "",
        s.subject ?? "",
        s.updatedAt ?? "",
        s.deletedAt ?? "",
      ]
        .map(escapeCsv)
        .join(CSV_DELIMITER)
    );
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/** @param {NoteRecord[]} notes */
export function notesToCsv(notes) {
  const lines = [NOTE_CSV_COLUMNS.join(CSV_DELIMITER)];
  for (const n of notes) {
    lines.push(
      [
        n.id,
        n.sessionId ?? "",
        n.timerId ?? "",
        n.title,
        n.body,
        JSON.stringify(n.links || []),
        n.pinned ? "true" : "false",
        n.createdAt,
        n.updatedAt,
        n.deletedAt ?? "",
      ]
        .map(escapeCsv)
        .join(CSV_DELIMITER)
    );
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/** @param {TimerRecord[]} timers */
export function timersToCsv(timers) {
  const lines = [TIMER_CSV_COLUMNS.join(CSV_DELIMITER)];
  for (const t of timers) {
    lines.push(
      [
        t.id,
        t.name,
        t.subject ?? "",
        t.color,
        t.icon,
        t.focusSeconds,
        t.shortBreakSeconds,
        t.longBreakSeconds,
        t.longBreakEvery,
        t.sortOrder,
        t.archived ? "true" : "false",
        t.createdAt,
        t.updatedAt,
        t.deletedAt ?? "",
      ]
        .map(escapeCsv)
        .join(CSV_DELIMITER)
    );
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

function parseCsv(text, delimiter) {
  const input = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let i = 0;
  let inQuotes = false;

  while (i < input.length) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      cell += ch;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === delimiter) {
      row.push(cell);
      cell = "";
      i += 1;
      continue;
    }
    if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i += 1;
      continue;
    }
    if (ch === "\r") {
      i += 1;
      continue;
    }
    cell += ch;
    i += 1;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ""));
}

function detectCsvDelimiter(text) {
  const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/)[0] || "";
  const semis = (firstLine.match(/;/g) || []).length;
  const commas = (firstLine.match(/,/g) || []).length;
  return semis >= commas ? ";" : ",";
}

function parseCsvSessions(trimmed) {
  const rows = parseCsv(trimmed, detectCsvDelimiter(trimmed));
  if (rows.length < 2) {
    throw new Error("CSV sem dados. É necessário o cabeçalho e ao menos uma linha.");
  }
  const header = rows[0].map((h) => h.trim());
  const required = ["id", "type", "start", "end", "plannedDurationMs", "actualDurationMs", "status"];
  const missing = required.filter((col) => !header.includes(col));
  if (missing.length) {
    throw new Error(
      `CSV incompleto. Colunas obrigatórias ausentes: ${missing.join(", ")}. Separador: vírgula ou ponto e vírgula.`
    );
  }
  const indexOf = Object.fromEntries(header.map((col, idx) => [col, idx]));
  const sessions = rows.slice(1).map((cols, index) => {
    /** @type {Record<string, string>} */
    const obj = {};
    for (const col of CSV_COLUMNS) {
      obj[col] = cols[indexOf[col]] ?? "";
    }
    // v1 CSV without updatedAt/deletedAt still works
    if (!obj.updatedAt) obj.updatedAt = obj.end || obj.start;
    try {
      return normalizeSession(obj);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Erro na linha ${index + 2}: ${msg}`);
    }
  });
  return sessions;
}

function parseCsvNotes(trimmed) {
  const rows = parseCsv(trimmed, detectCsvDelimiter(trimmed));
  if (rows.length < 2) {
    throw new Error("CSV de notas sem dados.");
  }
  const header = rows[0].map((h) => h.trim());
  const required = ["id", "title", "body"];
  const missing = required.filter((col) => !header.includes(col));
  if (missing.length) {
    throw new Error(`CSV de notas incompleto. Ausentes: ${missing.join(", ")}.`);
  }
  const indexOf = Object.fromEntries(header.map((col, idx) => [col, idx]));
  return rows.slice(1).map((cols, index) => {
    /** @type {Record<string, string>} */
    const obj = {};
    for (const col of NOTE_CSV_COLUMNS) {
      obj[col] = cols[indexOf[col]] ?? "";
    }
    try {
      return normalizeNote(obj);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Erro na nota linha ${index + 2}: ${msg}`);
    }
  });
}

/**
 * @param {string} text
 * @returns {{ sessions: SessionRecord[], notes: NoteRecord[], timers: TimerRecord[], settings: object | null, source: 'json' | 'csv' | 'notes-csv' | 'timers-csv' }}
 */
export function parseImportText(text) {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Arquivo vazio. Exporte pelo app e tente novamente.");
  }

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    let data;
    try {
      data = JSON.parse(trimmed);
    } catch {
      throw new Error("JSON inválido. Verifique se o arquivo não foi alterado.");
    }

    let sessionsRaw;
    let notesRaw = [];
    let timersRaw = [];
    let settings = null;

    if (Array.isArray(data)) {
      sessionsRaw = data;
    } else if (data && typeof data === "object") {
      const version = Number(data.schemaVersion);
      if (data.schemaVersion != null && version > SCHEMA_VERSION) {
        throw new Error(
          `Versão de esquema não suportada (${data.schemaVersion}). Este app espera até a versão ${SCHEMA_VERSION}.`
        );
      }
      if (!Array.isArray(data.sessions)) {
        throw new Error('JSON sem a lista "sessions". Use um arquivo exportado por este app.');
      }
      sessionsRaw = data.sessions;
      if (Array.isArray(data.notes)) notesRaw = data.notes;
      if (Array.isArray(data.timers)) timersRaw = data.timers;
      if (data.settings && typeof data.settings === "object") settings = data.settings;
    } else {
      throw new Error("Formato JSON não reconhecido.");
    }

    const sessions = sessionsRaw.map((row, index) => {
      try {
        return normalizeSession(row);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`Erro na sessão #${index + 1}: ${msg}`);
      }
    });
    const notes = notesRaw.map((row, index) => {
      try {
        return normalizeNote(row);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`Erro na nota #${index + 1}: ${msg}`);
      }
    });
    const timers = (timersRaw.length ? timersRaw : [createDefaultTimerRecord()]).map((row, index) => {
      try {
        return normalizeTimer(row);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`Erro no timer #${index + 1}: ${msg}`);
      }
    });

    return { sessions, notes, timers, settings, source: "json" };
  }

  // Detect notes CSV vs timers CSV vs sessions CSV by header
  const headerLine = trimmed.replace(/^\uFEFF/, "").split(/\r?\n/)[0] || "";
  if (/\bfocusSeconds\b/i.test(headerLine) && /\bname\b/i.test(headerLine)) {
    return {
      sessions: [],
      notes: [],
      timers: parseCsvTimers(trimmed),
      settings: null,
      source: "timers-csv",
    };
  }
  if (/\bbody\b/i.test(headerLine) && /\btitle\b/i.test(headerLine) && !/\btype\b/i.test(headerLine)) {
    return {
      sessions: [],
      notes: parseCsvNotes(trimmed),
      timers: [],
      settings: null,
      source: "notes-csv",
    };
  }

  return {
    sessions: parseCsvSessions(trimmed),
    notes: [],
    timers: [],
    settings: null,
    source: "csv",
  };
}

function parseCsvTimers(trimmed) {
  const rows = parseCsv(trimmed, detectCsvDelimiter(trimmed));
  if (rows.length < 2) throw new Error("CSV de timers sem dados.");
  const header = rows[0].map((h) => h.trim());
  const required = ["id", "name", "focusSeconds"];
  const missing = required.filter((col) => !header.includes(col));
  if (missing.length) {
    throw new Error(`CSV de timers incompleto. Ausentes: ${missing.join(", ")}.`);
  }
  const indexOf = Object.fromEntries(header.map((col, idx) => [col, idx]));
  return rows.slice(1).map((cols, index) => {
    /** @type {Record<string, string>} */
    const obj = {};
    for (const col of TIMER_CSV_COLUMNS) {
      obj[col] = cols[indexOf[col]] ?? "";
    }
    try {
      return normalizeTimer(obj);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Erro no timer linha ${index + 2}: ${msg}`);
    }
  });
}

export function downloadBlob(content, filename, mime) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
