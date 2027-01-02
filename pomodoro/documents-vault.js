/** Obsidian-compatible zip import/export for documents (+ optional notes). */

import { t } from "./i18n.js";

const JSZIP_URL = "https://esm.sh/jszip@3.10.1";

/** @type {Promise<any> | null} */
let jszipPromise = null;

function loadJSZip() {
  if (!jszipPromise) {
    jszipPromise = import(/* @vite-ignore */ JSZIP_URL).then((m) => m.default || m);
  }
  return jszipPromise;
}

export function sanitizeVaultFilename(title) {
  const base = String(title || "documento")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `${base || "documento"}.md`;
}

function frontmatter(doc) {
  const lines = ["---"];
  lines.push(`id: ${doc.id}`);
  if (doc.timerId) lines.push(`timerId: ${doc.timerId}`);
  if (doc.filename) lines.push(`filename: ${JSON.stringify(doc.filename)}`);
  lines.push("pomodoro-export: 1");
  lines.push("---", "");
  return lines.join("\n");
}

/**
 * @param {import('./db.js').DocumentRecord[]} documents
 * @param {{ notes?: import('./db.js').NoteRecord[], includeNotes?: boolean }} [opts]
 */
export async function exportObsidianZip(documents, opts = {}) {
  const JSZip = await loadJSZip();
  const zip = new JSZip();
  const used = new Set();
  const addFile = (name, content) => {
    let final = name;
    let i = 2;
    while (used.has(final.toLowerCase())) {
      final = name.replace(/\.md$/i, `-${i}.md`);
      i += 1;
    }
    used.add(final.toLowerCase());
    zip.file(final, content);
  };

  for (const doc of documents || []) {
    if (!doc || doc.deletedAt) continue;
    const name = sanitizeVaultFilename(doc.filename || doc.title);
    addFile(name, `${frontmatter(doc)}${doc.body || ""}\n`);
  }

  if (opts.includeNotes) {
    const folder = zip.folder("notes");
    for (const note of opts.notes || []) {
      if (!note || note.deletedAt) continue;
      const name = sanitizeVaultFilename(note.title);
      folder.file(name, `# ${note.title || "Nota"}\n\n${note.body || ""}\n`);
    }
  }

  const blob = await zip.generateAsync({ type: "blob" });
  return blob;
}

function parseFrontmatter(raw) {
  const text = String(raw || "");
  if (!text.startsWith("---\n")) return { meta: {}, body: text };
  const end = text.indexOf("\n---\n", 4);
  if (end < 0) return { meta: {}, body: text };
  const header = text.slice(4, end);
  const body = text.slice(end + 5);
  /** @type {Record<string, string>} */
  const meta = {};
  for (const line of header.split("\n")) {
    const m = /^(\w+):\s*(.*)$/.exec(line.trim());
    if (!m) continue;
    meta[m[1]] = m[2].replace(/^"|"$/g, "");
  }
  return { meta, body };
}

/**
 * @param {Blob | ArrayBuffer | Uint8Array} file
 * @returns {Promise<{ title: string, body: string, filename: string, id?: string, timerId?: string | null }[]>}
 */
export async function importObsidianZip(file) {
  const JSZip = await loadJSZip();
  const zip = await JSZip.loadAsync(file);
  const docs = [];
  const names = Object.keys(zip.files).sort();
  for (const name of names) {
    const entry = zip.files[name];
    if (!entry || entry.dir) continue;
    if (name.startsWith(".obsidian/")) continue;
    if (!/\.md$/i.test(name)) continue;
    const raw = await entry.async("string");
    const { meta, body } = parseFrontmatter(raw);
    const base = name.split("/").pop() || name;
    const titleFromName = base.replace(/\.md$/i, "");
    const heading = /^#\s+(.+)$/m.exec(body);
    docs.push({
      id: meta.id || undefined,
      title: titleFromName || heading?.[1] || t("docs.untitled"),
      body: body.trimStart(),
      filename: name,
      timerId: meta.timerId || null,
    });
  }
  return docs;
}

/**
 * Read a single .md File from an <input type=file>.
 * @param {File} file
 */
export async function readMarkdownFile(file) {
  const text = await file.text();
  const { meta, body } = parseFrontmatter(text);
  const titleFromName = String(file.name || "").replace(/\.md$/i, "");
  const heading = /^#\s+(.+)$/m.exec(body);
  return {
    id: meta.id || undefined,
    title: titleFromName || heading?.[1] || t("docs.untitled"),
    body: body.trimStart(),
    filename: file.name,
    timerId: meta.timerId || null,
  };
}
