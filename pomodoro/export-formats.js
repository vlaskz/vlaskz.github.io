/** Browser-side export helpers: XLSX (SheetJS), ODT (zip), PDF (print). */

import { notesToPrintHtml, openPrintHtml } from "./notes-export.js";
import { escapeHtml } from "./markdown.js";
import { t } from "./i18n.js";

const XLSX_URL = "https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs";
const JSZIP_URL = "https://esm.sh/jszip@3.10.1";

/** @type {Promise<any> | null} */
let xlsxPromise = null;
/** @type {Promise<any> | null} */
let jszipPromise = null;

function loadXlsx() {
  if (!xlsxPromise) xlsxPromise = import(/* @vite-ignore */ XLSX_URL);
  return xlsxPromise;
}

function loadJSZip() {
  if (!jszipPromise) {
    jszipPromise = import(/* @vite-ignore */ JSZIP_URL).then((m) => m.default || m);
  }
  return jszipPromise;
}

/**
 * @param {{ sessions?: object[], timers?: object[], scheduled?: object[], notes?: object[], documents?: object[] }} tables
 */
export async function buildWorkbookBlob(tables) {
  const XLSX = await loadXlsx();
  const wb = XLSX.utils.book_new();
  const add = (name, rows) => {
    const sheet = XLSX.utils.json_to_sheet(rows || []);
    XLSX.utils.book_append_sheet(wb, sheet, name.slice(0, 31));
  };
  if (tables.sessions) {
    add(
      t("export.sheet.sessions"),
      tables.sessions.map((s) => ({
        id: s.id,
        type: s.type,
        start: s.start,
        end: s.end,
        status: s.status,
        label: s.label,
        timerId: s.timerId,
        subject: s.subject,
        plannedDurationMs: s.plannedDurationMs,
        actualDurationMs: s.actualDurationMs,
      }))
    );
  }
  if (tables.timers) {
    add(
      t("export.sheet.subjects"),
      tables.timers.map((t) => ({
        id: t.id,
        name: t.name,
        subject: t.subject,
        color: t.color,
        focusSeconds: t.focusSeconds,
        shortBreakSeconds: t.shortBreakSeconds,
        longBreakSeconds: t.longBreakSeconds,
        archived: t.archived,
      }))
    );
  }
  if (tables.scheduled) {
    add(
      t("export.sheet.agenda"),
      tables.scheduled.map((s) => ({
        id: s.id,
        title: s.title,
        subject: s.subject,
        startsAt: s.startsAt,
        endsAt: s.endsAt,
        status: s.status,
        timerId: s.timerId,
        noteId: s.noteId,
      }))
    );
  }
  if (tables.notes) {
    add(
      t("export.sheet.notes"),
      tables.notes.map((n) => ({
        id: n.id,
        title: n.title,
        timerId: n.timerId,
        pinned: n.pinned,
        body: n.body,
        updatedAt: n.updatedAt,
      }))
    );
  }
  if (tables.documents) {
    add(
      t("export.sheet.docs"),
      tables.documents.map((d) => ({
        id: d.id,
        title: d.title,
        timerId: d.timerId,
        filename: d.filename,
        body: d.body,
        updatedAt: d.updatedAt,
      }))
    );
  }
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

function odtParagraph(text) {
  const lines = String(text || "").split(/\n/);
  return lines
    .map((line) => {
      if (!line.trim()) return "<text:p text:style-name=\"Standard\"/>";
      return `<text:p text:style-name="Standard">${escapeXml(line)}</text:p>`;
    })
    .join("");
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Build a minimal ODT (OpenDocument Text) from note/document records.
 * @param {{ title: string, body: string }[]} docs
 */
export async function buildOdtBlob(docs) {
  const JSZip = await loadJSZip();
  const zip = new JSZip();
  zip.file("mimetype", "application/vnd.oasis.opendocument.text", { compression: "STORE" });
  zip.file(
    "META-INF/manifest.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0">
  <manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`
  );
  zip.file(
    "meta.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-meta xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" office:version="1.2">
  <office:meta><meta:generator>StudyOnSteroids</meta:generator></office:meta>
</office:document-meta>`
  );
  zip.file(
    "styles.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" office:version="1.2">
  <office:styles/>
</office:document-styles>`
  );
  const body = (docs || [])
    .map((d) => {
      const title = escapeXml(d.title || t("notes.untitled"));
      return `<text:h text:style-name="Heading_20_1" text:outline-level="1">${title}</text:h>${odtParagraph(d.body || "")}`;
    })
    .join("");
  zip.file(
    "content.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  office:version="1.2">
  <office:body><office:text>${body}</office:text></office:body>
</office:document-content>`
  );
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.oasis.opendocument.text" });
}

/**
 * @param {object[]} notesOrDocs
 * @param {{ timers?: object[], renderMarkdown: Function, title?: string, theme?: 'light'|'dark' }} opts
 */
export async function exportNotesDocumentsPdf(notesOrDocs, opts) {
  const html = await notesToPrintHtml(notesOrDocs, opts);
  return openPrintHtml(html);
}

export function scheduledToCsv(rows, delimiter = ";") {
  const cols = ["id", "title", "subject", "startsAt", "endsAt", "status", "timerId", "noteId"];
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    if (s.includes('"') || s.includes(delimiter) || s.includes("\n")) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [cols.join(delimiter)];
  for (const row of rows || []) {
    lines.push(cols.map((c) => esc(row[c])).join(delimiter));
  }
  return lines.join("\n");
}

export { escapeHtml };
