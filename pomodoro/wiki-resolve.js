/** Resolve Obsidian wikilinks across notes and documents; build backlinks. */

import { collectWikiTargets, normalizeTitleKey, slugifyHeading } from "./obsidian-parse.js";
import { t } from "./i18n.js";

/**
 * @typedef {{ id: string, title?: string, body?: string, deletedAt?: string | null, kind?: 'note' | 'document' }} WikiItem
 */

/**
 * @param {WikiItem[]} notes
 * @param {WikiItem[]} documents
 */
export function buildWikiCatalog(notes = [], documents = []) {
  /** @type {Map<string, WikiItem[]>} */
  const byTitle = new Map();
  const add = (item, kind) => {
    if (!item || item.deletedAt) return;
    const key = normalizeTitleKey(item.title);
    if (!key) return;
    const row = { ...item, kind };
    if (!byTitle.has(key)) byTitle.set(key, []);
    byTitle.get(key).push(row);
  };
  for (const d of documents) add(d, "document");
  for (const n of notes) add(n, "note");
  return byTitle;
}

/**
 * Prefer documents over notes when titles collide.
 * @param {Map<string, WikiItem[]>} catalog
 * @param {string} title
 */
export function resolveWikiTarget(catalog, title) {
  const key = normalizeTitleKey(title);
  const list = catalog.get(key) || [];
  if (!list.length) return null;
  return list.find((x) => x.kind === "document") || list[0];
}

/**
 * @param {string} body
 * @param {string | null} section
 * @param {string | null} block
 */
export function extractTargetExcerpt(body, section = null, block = null) {
  const text = String(body || "");
  if (block) {
    const lines = text.split(/\r?\n/);
    const idx = lines.findIndex((l) => l.includes(`^${block}`));
    if (idx >= 0) {
      const start = Math.max(0, idx - 2);
      return lines.slice(start, idx + 1).join("\n").replace(/\s*\^[^\s]+/g, "").trim();
    }
  }
  if (section) {
    const want = slugifyHeading(section);
    const lines = text.split(/\r?\n/);
    let start = -1;
    for (let i = 0; i < lines.length; i += 1) {
      const h = /^(#{1,6})\s+(.+)$/.exec(lines[i].trim());
      if (h && slugifyHeading(h[2]) === want) {
        start = i;
        break;
      }
    }
    if (start >= 0) {
      const out = [];
      for (let i = start; i < lines.length; i += 1) {
        if (i > start && /^(#{1,6})\s+/.test(lines[i].trim())) break;
        out.push(lines[i]);
      }
      return out.join("\n").trim();
    }
  }
  return text.slice(0, 400).trim();
}

/**
 * @param {WikiItem[]} notes
 * @param {WikiItem[]} documents
 * @returns {Map<string, { from: WikiItem, alias: string | null }[]>}
 */
export function buildBacklinkIndex(notes = [], documents = []) {
  const catalog = buildWikiCatalog(notes, documents);
  /** @type {Map<string, { from: WikiItem, alias: string | null }[]>} */
  const index = new Map();
  const all = [
    ...documents.filter((d) => d && !d.deletedAt).map((d) => ({ ...d, kind: "document" })),
    ...notes.filter((n) => n && !n.deletedAt).map((n) => ({ ...n, kind: "note" })),
  ];
  for (const item of all) {
    const targets = collectWikiTargets(item.body || "");
    for (const t of targets) {
      const resolved = resolveWikiTarget(catalog, t.title);
      const key = resolved ? `${resolved.kind}:${resolved.id}` : `title:${normalizeTitleKey(t.title)}`;
      if (!index.has(key)) index.set(key, []);
      index.get(key).push({ from: item, alias: t.alias });
    }
  }
  return index;
}

/**
 * @param {Map<string, { from: WikiItem, alias: string | null }[]>} index
 * @param {WikiItem} item
 */
export function listBacklinksFor(index, item) {
  if (!item?.id) return [];
  const key = `${item.kind || "note"}:${item.id}`;
  const rows = index.get(key) || [];
  // de-dupe by from.id
  const seen = new Set();
  return rows.filter((r) => {
    const id = r.from?.id;
    if (!id || seen.has(id) || id === item.id) return false;
    seen.add(id);
    return true;
  });
}

/**
 * Autocomplete suggestions for [[ or @
 * @param {string} query
 * @param {{ notes?: WikiItem[], documents?: WikiItem[], timers?: { id: string, name?: string, subject?: string }[] }} pools
 */
export function suggestWikiTargets(query, pools = {}) {
  const q = normalizeTitleKey(query);
  const out = [];
  for (const d of pools.documents || []) {
    if (d.deletedAt) continue;
    const title = d.title || "";
    if (!q || normalizeTitleKey(title).includes(q)) {
      out.push({ kind: "document", id: d.id, title, label: `Doc · ${title}` });
    }
  }
  for (const n of pools.notes || []) {
    if (n.deletedAt) continue;
    const title = n.title || "";
    if (!q || normalizeTitleKey(title).includes(q)) {
      out.push({ kind: "note", id: n.id, title, label: t("wiki.note", { title }) });
    }
  }
  for (const t of pools.timers || []) {
    const title = t.name || "";
    const subject = t.subject || "";
    const hay = normalizeTitleKey(`${title} ${subject}`);
    if (!q || hay.includes(q)) {
      out.push({
        kind: "timer",
        id: t.id,
        title,
        label: subject ? t("wiki.subjectTopic", { title, subject }) : t("wiki.subject", { title }),
      });
    }
  }
  return out.slice(0, 12);
}
