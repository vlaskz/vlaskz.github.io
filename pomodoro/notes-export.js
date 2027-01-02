/** Print / PDF helpers for notes (browser print → Save as PDF). */

import { escapeHtml } from "./markdown.js";
import { formatDateTime, t } from "./i18n.js";

/**
 * @param {string} bodyHtml
 * @param {{ title?: string, meta?: string, theme?: 'light' | 'dark' }} [opts]
 */
export function buildNotesPrintDocument(bodyHtml, opts = {}) {
  const title = opts.title || t("notes.exportTitle");
  const meta = opts.meta || "";
  const theme = opts.theme === "dark" ? "dark" : "light";
  const bg = theme === "dark" ? "#1a1d24" : "#f7f8fb";
  const fg = theme === "dark" ? "#e8eaef" : "#1f2430";
  const muted = theme === "dark" ? "#9aa3b2" : "#5c6575";
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.css" />
  <style>
    :root { color-scheme: ${theme}; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 1.5rem;
      font: 15px/1.55 "Manrope", "Segoe UI", system-ui, sans-serif;
      color: ${fg};
      background: ${bg};
    }
    h1 { font-size: 1.35rem; margin: 0 0 0.35rem; break-after: avoid; page-break-after: avoid; }
    .meta { color: ${muted}; font-size: 0.85rem; margin: 0 0 1.25rem; }
    /* Allow notes to split across pages. break-inside:avoid on a long .note
       makes Chromium move the whole article to page 2, leaving page 1 with only the title. */
    .note { break-inside: auto; page-break-inside: auto; margin: 0 0 1.5rem; padding-bottom: 1rem; border-bottom: 1px solid color-mix(in srgb, ${muted} 35%, transparent); }
    .note:last-child { border-bottom: 0; }
    .note h2 { font-size: 1.1rem; margin: 0 0 0.35rem; break-after: avoid; page-break-after: avoid; }
    .note-meta { color: ${muted}; font-size: 0.8rem; margin: 0 0 0.65rem; break-after: avoid; page-break-after: avoid; }
    .markdown-body h1, .markdown-body h2, .markdown-body h3 { line-height: 1.25; break-after: avoid; page-break-after: avoid; }
    .markdown-body p, .markdown-body li { margin: 0.35rem 0; }
    .markdown-body code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9em; }
    .markdown-body .katex-display { margin: 0.75rem 0; overflow-x: auto; }
    .markdown-body img, .markdown-body svg, .note-image { max-width: 100%; height: auto; }
    .markdown-body img, .note-image { display: block; margin: 0.6rem 0; }
    .markdown-body img[data-align="left"] { margin-right: auto; }
    .markdown-body img[data-align="right"] { margin-left: auto; }
    .markdown-body img[data-align="center"] { margin-left: auto; margin-right: auto; }
    .note-links { margin: 0.75rem 0 0; padding: 0; list-style: none; }
    .note-links a { color: inherit; }
    @media print {
      html, body { height: auto; overflow: visible; background: white; color: black; padding: 0; }
      .meta, .note-meta { color: #444; }
      .note { border-color: #ccc; break-inside: auto; page-break-inside: auto; }
    }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  ${meta ? `<p class="meta">${escapeHtml(meta)}</p>` : ""}
  ${bodyHtml}
  <script>
    window.addEventListener("load", function () {
      setTimeout(function () {
        try { window.focus(); window.print(); } catch (e) {}
      }, 250);
    });
  </script>
</body>
</html>`;
}

/**
 * @param {import('./db.js').NoteRecord[]} notes
 * @param {{ timers?: import('./db.js').TimerRecord[], renderMarkdown: (src: string) => string, title?: string, theme?: 'light' | 'dark' }} opts
 */
export async function notesToPrintHtml(notes, opts) {
  const timers = opts.timers || [];
  const byId = new Map(timers.map((t) => [t.id, t]));
  const parts = await Promise.all((notes || []).map(async (note) => {
    const timer = note.timerId ? byId.get(note.timerId) : null;
    const timerLabel = timer
      ? timer.subject
        ? `${timer.name === "Geral" ? t("timer.defaultName") : timer.name} · ${timer.subject === "Geral" ? t("timer.defaultName") : timer.subject}`
        : timer.name === "Geral"
          ? t("timer.defaultName")
          : timer.name
      : t("notes.filter.none");
    const body = await opts.renderMarkdown(note.body || "");
    const links = Array.isArray(note.links) ? note.links : [];
    const linksHtml = links.length
      ? `<ul class="note-links">${links
          .map(
            (l) =>
              `<li><a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.title || l.url)}</a></li>`
          )
          .join("")}</ul>`
      : "";
    return `<article class="note">
      <h2>${escapeHtml(note.title || t("notes.untitled"))}</h2>
      <p class="note-meta">${escapeHtml(timerLabel)}${note.pinned ? ` · ${escapeHtml(t("notes.pinned"))}` : ""}</p>
      <div class="markdown-body">${body}</div>
      ${linksHtml}
    </article>`;
  }));
  return buildNotesPrintDocument(parts.join("\n"), {
    title: opts.title || t("notes.exportTitle"),
    meta: t("notes.exportedAt", { when: formatDateTime(new Date()), count: parts.length }),
    theme: opts.theme,
  });
}

/**
 * Open a print window so the user can save as PDF.
 * @param {string} html
 * @returns {Window | null}
 */
export function openPrintHtml(html) {
  // Do not pass noopener/noreferrer in the features string: modern browsers then
  // return null from window.open even when the tab actually opens, which made
  // callers show a false "allow pop-ups" toast while leaving a blank tab.
  const win = window.open("", "_blank");
  if (!win) return null;
  try {
    win.opener = null;
  } catch {
    /* ignore */
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  return win;
}
