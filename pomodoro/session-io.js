/** Export / import for Pomodoro session logs (JSON + CSV). */

export const SCHEMA_VERSION = 1;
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
];

const TYPE_VALUES = new Set(["foco", "pausa_curta", "pausa_longa"]);
const STATUS_VALUES = new Set(["concluida", "pulada", "interrompida"]);

/**
 * @typedef {import('./db.js').SessionRecord} SessionRecord
 */

/**
 * @param {string} value
 * @returns {string | null}
 */
function normalizeIso(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

/**
 * @param {unknown} raw
 * @returns {SessionRecord}
 */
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

  return {
    id,
    type: /** @type {SessionRecord['type']} */ (type),
    start,
    end,
    plannedDurationMs: Math.round(plannedDurationMs),
    actualDurationMs: Math.round(actualDurationMs),
    status: /** @type {SessionRecord['status']} */ (status),
    label,
  };
}

/**
 * @param {SessionRecord[]} sessions
 * @param {{ settings?: object | null, includeSettings?: boolean }} [opts]
 */
export function buildExportPayload(sessions, opts = {}) {
  /** @type {Record<string, unknown>} */
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    delimiterNote:
      "CSV exports use UTF-8 with BOM and semicolon (;) separators for Excel compatibility in pt-BR locales.",
    sessions,
  };
  if (opts.includeSettings && opts.settings) {
    payload.settings = opts.settings;
  }
  return payload;
}

/** @param {SessionRecord[]} sessions */
export function sessionsToCsv(sessions) {
  const escape = (value) => {
    const text = value == null ? "" : String(value);
    if (/[";\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  };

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
      ]
        .map(escape)
        .join(CSV_DELIMITER)
    );
  }
  // UTF-8 BOM for Excel accent support
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/**
 * @param {string} text
 * @param {string} delimiter
 * @returns {string[][]}
 */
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

/**
 * @param {string} text
 * @returns {{ sessions: SessionRecord[], settings: object | null, source: 'json' | 'csv' }}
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
    let settings = null;
    if (Array.isArray(data)) {
      sessionsRaw = data;
    } else if (data && typeof data === "object") {
      if (data.schemaVersion != null && Number(data.schemaVersion) !== SCHEMA_VERSION) {
        // Accept forward-compatible if sessions array exists; still warn via version check soft
        if (!Array.isArray(data.sessions)) {
          throw new Error(
            `Versão de esquema não suportada (${data.schemaVersion}). Este app espera a versão ${SCHEMA_VERSION}.`
          );
        }
      }
      if (!Array.isArray(data.sessions)) {
        throw new Error('JSON sem a lista "sessions". Use um arquivo exportado por este app.');
      }
      sessionsRaw = data.sessions;
      if (data.settings && typeof data.settings === "object") {
        settings = data.settings;
      }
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

    return { sessions, settings, source: "json" };
  }

  const rows = parseCsv(trimmed, detectCsvDelimiter(trimmed));
  if (rows.length < 2) {
    throw new Error("CSV sem dados. É necessário o cabeçalho e ao menos uma linha.");
  }

  const header = rows[0].map((h) => h.trim());
  const missing = CSV_COLUMNS.filter((col) => !header.includes(col));
  if (missing.length) {
    throw new Error(
      `CSV incompleto. Colunas obrigatórias ausentes: ${missing.join(", ")}. Separador: vírgula ou ponto e vírgula.`
    );
  }

  const indexOf = Object.fromEntries(CSV_COLUMNS.map((col) => [col, header.indexOf(col)]));
  const sessions = rows.slice(1).map((cols, index) => {
    /** @type {Record<string, string>} */
    const obj = {};
    for (const col of CSV_COLUMNS) {
      obj[col] = cols[indexOf[col]] ?? "";
    }
    try {
      return normalizeSession(obj);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Erro na linha ${index + 2}: ${msg}`);
    }
  });

  return { sessions, settings: null, source: "csv" };
}

/**
 * @param {BlobPart} content
 * @param {string} filename
 * @param {string} mime
 */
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
