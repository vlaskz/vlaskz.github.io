/** Print / PDF helpers for notes (browser print → Save as PDF). Vector, selectable text. */

import { escapeHtml } from "./markdown.js";
import { formatDateTime, getLocale, t } from "./i18n.js";

/** Visible product name on exported PDFs (issue #92 / #91). */
export const PDF_BRAND_NAME = "StudyOnSteroids";
export const PDF_APP_URL = "https://vlaskz.github.io/pomodoro/";
export const PDF_APP_HOST = "vlaskz.github.io/pomodoro";

const INDIGO = "#1F1D4F";
const HEADER_CROW_DATA_URI =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAD8ElEQVR4nLRWfUySWxg/IIjiDVK8CTdKMifXrjbndp3u3lqtT/vAvj//qvxY31a02mxlW67+iSjbilqtzVbmH1pbLbNWRtPSrBAjCgWhFApFREAUEHsmzcj35ZW31W/s7OXsd87vPM9znuc5tOHhYfQ7QQ2RZzB8Rj+FUAUkp2/AWF/f0ttrR2RAJFB9/7nV+m27ZkWr0znw6GEjjLhkm81BWoDPn1S4RzI05IPvsDBqu66zs6NrYMCNZfp8vm1bS8gJXC+rnp7It9v7jx29BH/juJw3Co3d0d9jsY1hNje3qt/pu7t6yQlYLLYc0cFdu9feu1tXkHdKKJz65PErr8er15ueyRWBzP2F0qYmdfKMabj70IIJREVFCuJ5+XknhX/HP3jwgkqlgpeSkqZoNJ8+fDDMmp3mp7lcg2azVaFojeWwIf4TJ04IVaCjwyyXv2Gz/1C91aERLwNUqnafbzg+nuvnQA41vVQnJvLr6pqdDld+wQqsQFAXFR/PzS9YacF4XK3WazQf/d9vW3TnzlV4vEPmL1a32yuTVWH3wbfgSNFFCDIKAp3OCJEQCHjV1c9fNr6jUCgw6fF4RTmzsWR8C8QHN+/ctca/EhftOiOMEH804igY09OFGRkzUIgWwN2/c1tOUKbatB0xHBbYMTrj8XpxmfgWcDjsdevnoeCQXaiUnikPnCk6soWEAIBOp6Pg6O62vVcbEhL+8p9m/oJ/tW2d/pwfA0owP1RV1u4rlCIyyMxMKa84MWYyrLi4GJednCyg02n1dUoUGlJSp5tMFqOxC3Iw8HZQCCLZ3z+weFHhx5FOAGmM64FAwIEg//9JSbhytSgiItw/SSNYwGRGiESzIKUbG1TLlv9/SXYby4EAMJmMDRsX5uaJGIzwFqU2jEaFnBgVoBC3TKA2vFA9rX1dVnYfW6jj4mJklw+npSUR7IBjgVLZdvNGDZQwKF4tyjaoAbgrodBuyxVFR09AhPhBAC5fVeWT8psPtdrOMTwWK6qvzwlenjz5T2gSuXk523esQiHgu0Bt7etrV+9Cj8TuDrfitGQvFNHS0gomMxKKg0DABd8S1JJRfE+0OXPS4YyRkQwsSXJm74KFGUnCqaXnxWLxJrfH63C4VuYc6unpQ+PhhyB3ma0lJdd6rfboGJZBbwoPp/OnTDog3sTjxQauOSu9BS0ejpKdnQXXn4RAiIBKnr0kCzqPydQ9c2YiMZmGSAL62uCgWyopj+PGpI63Owr94TWKkSRiCKbxliz9T99uHJdPWkD+VLF6zVyICpRSSGPIc/RrBeBJAT+H01VT05CZlQopScyn/NzrGjR43FgWO2pcJuV3P9+/AgAA//++5nY7AAAABklEQVQDALOByr3dlwtYAAAAAElFTkSuQmCC";

function assetBase() {
  try {
    return new URL(".", import.meta.url).href;
  } catch {
    return "./";
  }
}

function crowUrl() {
  return `${assetBase()}icons/pdf-crow.png`;
}

function formatCoverDate(date = new Date()) {
  return new Intl.DateTimeFormat(getLocale(), { dateStyle: "long" }).format(date);
}

function formatExportDate(date = new Date()) {
  return new Intl.DateTimeFormat(getLocale(), { dateStyle: "medium" }).format(date);
}

function cssString(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, " ");
}

/** Keep exported PDF titles on StudyOnSteroids even while catalog strings still say SOS. */
function brandedPdfTitle(title) {
  return String(title || t("notes.exportTitle")).replace(/\bSOS\b/g, PDF_BRAND_NAME);
}

function stripTags(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(text, index) {
  const base = stripTags(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `sec-${index}-${base || "heading"}`;
}

/**
 * Add heading ids, wrap captioned images, and collect H1/H2 for an optional TOC.
 * @param {string} html
 */
export function decoratePrintHtml(html) {
  let index = 0;
  /** @type {{ id: string, level: number, text: string }[]} */
  const headings = [];
  let out = String(html || "");

  out = out.replace(/<h([1-3])(\s[^>]*)?>([\s\S]*?)<\/h\1>/gi, (full, level, attrs = "", inner) => {
    index += 1;
    const idMatch = /\sid\s*=\s*["']([^"']+)["']/i.exec(attrs);
    const id = idMatch ? idMatch[1] : slugify(inner, index);
    const nextAttrs = idMatch ? attrs : `${attrs} id="${escapeHtml(id)}"`;
    if (Number(level) <= 2) {
      headings.push({ id, level: Number(level), text: stripTags(inner) });
    }
    return `<h${level}${nextAttrs}>${inner}</h${level}>`;
  });

  out = out.replace(/<img\b([^>]*?)>/gi, (full, attrs) => {
    if (/\bclass="[^"]*crow/.test(attrs)) return full;
    const altMatch = /\balt="([^"]*)"/i.exec(attrs);
    const alt = altMatch ? altMatch[1] : "";
    const img = `<img${attrs}>`;
    if (!alt) {
      return `<figure class="note-figure">${img}</figure>`;
    }
    return `<figure class="note-figure">${img}<figcaption>${alt}</figcaption></figure>`;
  });

  return { html: out, headings };
}

function buildTocHtml(headings) {
  if (!headings.length) return "";
  const items = headings
    .map(
      (h) =>
        `<li class="toc-l${h.level}"><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`
    )
    .join("");
  return `<nav class="pdf-toc" aria-label="${escapeHtml(t("pdf.toc"))}">
    <h1>${escapeHtml(t("pdf.toc"))}</h1>
    <ol>${items}</ol>
  </nav>`;
}

function shouldIncludeToc(headings, bodyHtml) {
  const textLen = stripTags(bodyHtml).length;
  return headings.length >= 3 || (headings.length >= 2 && textLen >= 1800);
}

function fontFaceCss(base) {
  const faces = [
    ["Manrope", 400, "manrope-400.woff2"],
    ["Manrope", 500, "manrope-500.woff2"],
    ["Manrope", 600, "manrope-600.woff2"],
    ["Manrope", 700, "manrope-700.woff2"],
    ["JetBrains Mono", 500, "JetBrainsMono-Medium.woff2"],
    ["JetBrains Mono", 700, "JetBrainsMono-Bold.woff2"],
  ];
  return faces
    .map(
      ([family, weight, file]) => `@font-face {
      font-family: "${family}";
      font-style: normal;
      font-weight: ${weight};
      font-display: swap;
      src: url("${base}fonts/${file}") format("woff2");
    }`
    )
    .join("\n");
}

function printCss(opts) {
  const pageWord = cssString(t("pdf.page"));
  const ofWord = cssString(t("pdf.of"));
  const exportDate = cssString(opts.exportDate);
  const docTitle = cssString(opts.title);
  const crow = cssString(HEADER_CROW_DATA_URI);
  return `
    ${fontFaceCss(assetBase())}
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      color: #1a1d24;
      font-family: "Manrope", "Segoe UI", system-ui, sans-serif;
      font-size: 11pt;
      line-height: 1.65;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    @page {
      size: A4;
      margin: 24mm;
      @top-left {
        content: url("${crow}") "  ${cssString(PDF_BRAND_NAME)}";
        color: ${INDIGO};
        font-family: "Manrope", "Segoe UI", sans-serif;
        font-size: 9pt;
        font-weight: 600;
      }
      @top-right {
        content: "${docTitle}";
        color: ${INDIGO};
        font-family: "Manrope", "Segoe UI", sans-serif;
        font-size: 9pt;
      }
      @bottom-left {
        content: "${pageWord} " counter(page) " ${ofWord} " counter(pages);
        color: #3d4454;
        font-family: "Manrope", "Segoe UI", sans-serif;
        font-size: 8.5pt;
      }
      @bottom-center {
        content: "${exportDate}";
        color: #5c6575;
        font-family: "Manrope", "Segoe UI", sans-serif;
        font-size: 8pt;
      }
      @bottom-right {
        content: "${cssString(PDF_APP_HOST)}";
        color: ${INDIGO};
        font-family: "Manrope", "Segoe UI", sans-serif;
        font-size: 8pt;
      }
    }
    @page:first {
      margin: 24mm;
      @top-left { content: none; }
      @top-right { content: none; }
      @bottom-left { content: none; }
      @bottom-center {
        content: "${cssString(PDF_BRAND_NAME)}";
        color: ${INDIGO};
        font-family: "Manrope", "Segoe UI", sans-serif;
        font-size: 9pt;
        font-weight: 600;
        opacity: 0.72;
      }
      @bottom-right { content: none; }
    }
    .page-frame {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      left: 0;
      border: 0.5pt solid ${INDIGO};
      border-radius: 6px;
      pointer-events: none;
      z-index: 0;
    }
    .pdf-cover, .pdf-toc, .pdf-body { position: relative; z-index: 1; }
    .pdf-cover {
      break-after: page;
      page-break-after: always;
      min-height: 236mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 10mm 8mm 16mm;
    }
    .pdf-cover .cover-crow {
      width: 78px;
      height: 78px;
      margin: 0 0 1.4rem;
    }
    .pdf-cover h1 {
      font-size: 28pt;
      line-height: 1.2;
      font-weight: 700;
      color: ${INDIGO};
      margin: 0 0 0.7rem;
      max-width: 150mm;
    }
    .pdf-cover .cover-subject {
      margin: 0 0 0.45rem;
      font-size: 13pt;
      color: #3d4454;
    }
    .pdf-cover .cover-date {
      margin: 1.1rem 0 0;
      font-size: 10.5pt;
      color: #5c6575;
    }
    .pdf-cover .cover-meta {
      margin: 0.35rem 0 0;
      font-size: 9.5pt;
      color: #6b7382;
    }
    .pdf-toc { break-after: page; page-break-after: always; padding: 4mm 6mm 6mm; }
    .pdf-body { padding: 4mm 6mm 6mm; }
    .pdf-toc h1 { font-size: 18pt; margin: 0 0 0.8rem; color: ${INDIGO}; }
    .pdf-toc ol { margin: 0; padding: 0 0 0 1.2rem; }
    .pdf-toc li { margin: 0.28rem 0; }
    .pdf-toc .toc-l2 { margin-left: 0.9rem; list-style: disc; }
    .pdf-toc a { color: inherit; text-decoration: none; }
    .note { break-inside: auto; page-break-inside: auto; margin: 0 0 1.35rem; }
    .note + .note { padding-top: 0.4rem; }
    h1, h2, h3, .markdown-body h1, .markdown-body h2, .markdown-body h3 {
      break-after: avoid;
      page-break-after: avoid;
      line-height: 1.28;
      color: ${INDIGO};
      font-weight: 700;
    }
    h1, .markdown-body h1 { font-size: 18pt; margin: 0.2rem 0 0.55rem; }
    h2, .markdown-body h2 { font-size: 14.5pt; margin: 1.05rem 0 0.4rem; }
    h3, .markdown-body h3 { font-size: 12.5pt; margin: 0.9rem 0 0.35rem; }
    .note-meta, .meta { color: #5c6575; font-size: 9.5pt; margin: 0 0 0.7rem; break-after: avoid; }
    .markdown-body p, .markdown-body li { margin: 0.38rem 0; orphans: 3; widows: 3; }
    .markdown-body a { color: ${INDIGO}; }
    .markdown-body .wiki-link {
      color: ${INDIGO};
      text-decoration: none;
      border-bottom: 1px dotted ${INDIGO};
      font-weight: 600;
    }
    .markdown-body .wiki-link-unresolved { color: #8a3d3d; border-bottom-style: dashed; }
    .markdown-body .wiki-embed {
      border: 0.6pt solid color-mix(in srgb, ${INDIGO} 35%, white);
      border-radius: 6px;
      padding: 0.55rem 0.75rem;
      margin: 0.7rem 0;
      break-inside: avoid;
    }
    .markdown-body blockquote {
      margin: 0.75rem 0;
      padding: 0.15rem 0 0.15rem 0.85rem;
      border-left: 3px solid ${INDIGO};
      color: #3d4454;
      break-inside: avoid;
    }
    .markdown-body pre, .markdown-body .code-block, .markdown-body .latex-fallback {
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 9pt;
      line-height: 1.5;
      background: #f3f4f8;
      border-radius: 6px;
      padding: 0.7rem 0.85rem;
      overflow: hidden;
      white-space: pre-wrap;
      break-inside: avoid;
    }
    .markdown-body code {
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.9em;
    }
    .markdown-body :not(pre) > code {
      background: #f3f4f8;
      border-radius: 4px;
      padding: 0.05rem 0.28rem;
    }
    .markdown-body table {
      width: 100%;
      max-width: 100%;
      table-layout: fixed;
      border-collapse: collapse;
      margin: 0.8rem 0;
      font-size: 10pt;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .markdown-body th, .markdown-body td {
      border: 0.4pt solid #d5d8e2;
      padding: 0.38rem 0.5rem;
      text-align: left;
      vertical-align: top;
    }
    .markdown-body th { background: #eceef6; color: ${INDIGO}; font-weight: 700; }
    .markdown-body tbody tr:nth-child(even) { background: #f6f7fb; }
    .markdown-body tr, .markdown-body thead { break-inside: avoid; page-break-inside: avoid; }
    .markdown-body ul.task-list { list-style: none; padding-left: 0; }
    .markdown-body li.task { display: flex; align-items: flex-start; gap: 0.5rem; break-inside: avoid; }
    .markdown-body .task-box {
      flex: 0 0 0.85rem;
      width: 0.85rem;
      height: 0.85rem;
      margin-top: 0.28rem;
      border: 1.1pt solid ${INDIGO};
      border-radius: 2px;
      background: #fff;
    }
    .markdown-body .task-box.is-checked {
      background: ${INDIGO};
      box-shadow: inset 0 0 0 1.5px #fff;
    }
    .markdown-body .task.is-done .task-text { color: #5c6575; text-decoration: line-through; }
    .markdown-body .katex, .markdown-body .katex-display { break-inside: avoid; }
    .markdown-body .katex-display { margin: 0.8rem 0; overflow: visible; }
    .note-figure, .markdown-body figure.note-figure {
      margin: 0.85rem auto;
      text-align: center;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .markdown-body img, .markdown-body svg, .note-image {
      max-width: 100%;
      height: auto;
      display: block;
      margin: 0.4rem auto;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .markdown-body img[data-align="left"] { margin-right: auto; margin-left: 0; }
    .markdown-body img[data-align="right"] { margin-left: auto; margin-right: 0; }
    .note-figure figcaption {
      margin-top: 0.3rem;
      font-size: 9pt;
      color: #5c6575;
      font-style: italic;
    }
    .note-links { margin: 0.75rem 0 0; padding: 0; list-style: none; }
    .note-links a { color: ${INDIGO}; }
    @media print {
      html, body { background: #fff !important; color: #1a1d24 !important; }
    }
  `;
}

/**
 * @param {string} bodyHtml
 * @param {{ title?: string, meta?: string, subject?: string, theme?: 'light' | 'dark', includeToc?: boolean }} [opts]
 */
export function buildNotesPrintDocument(bodyHtml, opts = {}) {
  const title = brandedPdfTitle(opts.title);
  const meta = opts.meta || "";
  const subject = opts.subject || "";
  const locale = getLocale();
  const lang = locale === "en" ? "en" : locale === "es" ? "es" : "pt-BR";
  const exportedAt = new Date();
  const coverDate = formatCoverDate(exportedAt);
  const exportDate = formatExportDate(exportedAt);
  const decorated = decoratePrintHtml(bodyHtml);
  const toc = (opts.includeToc ?? shouldIncludeToc(decorated.headings, decorated.html))
    ? buildTocHtml(decorated.headings)
    : "";
  const crow = escapeHtml(crowUrl());

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.css" />
  <style>${printCss({ title, exportDate })}</style>
</head>
<body>
  <div class="page-frame" aria-hidden="true"></div>
  <section class="pdf-cover">
    <img class="cover-crow" src="${crow}" alt="" />
    <h1>${escapeHtml(title)}</h1>
    ${subject ? `<p class="cover-subject">${escapeHtml(subject)}</p>` : ""}
    <p class="cover-date">${escapeHtml(coverDate)}</p>
    ${meta ? `<p class="cover-meta">${escapeHtml(meta)}</p>` : ""}
  </section>
  ${toc}
  <div class="pdf-body">
    ${decorated.html}
  </div>
  <script>
    window.addEventListener("load", function () {
      var go = function () {
        try { window.focus(); window.print(); } catch (e) {}
      };
      var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      fonts.then(function () { setTimeout(go, 200); }).catch(function () { setTimeout(go, 250); });
    });
  </script>
</body>
</html>`;
}

function timerLabelFor(note, byId) {
  const timer = note.timerId ? byId.get(note.timerId) : null;
  if (!timer) return t("notes.filter.none");
  if (timer.subject) {
    const name = timer.name === "Geral" ? t("timer.defaultName") : timer.name;
    const subject = timer.subject === "Geral" ? t("timer.defaultName") : timer.subject;
    return `${name} · ${subject}`;
  }
  return timer.name === "Geral" ? t("timer.defaultName") : timer.name;
}

function coverSubject(notes, timers) {
  const byId = new Map((timers || []).map((item) => [item.id, item]));
  const labels = [];
  for (const note of notes || []) {
    const timer = note.timerId ? byId.get(note.timerId) : null;
    if (!timer) continue;
    const subject = timer.subject && timer.subject !== "Geral" ? timer.subject : "";
    const name = timer.name && timer.name !== "Geral" ? timer.name : "";
    const label = subject || name;
    if (label && !labels.includes(label)) labels.push(label);
  }
  return labels.join(" · ");
}

/**
 * @param {import('./db.js').NoteRecord[]} notes
 * @param {{ timers?: import('./db.js').TimerRecord[], renderMarkdown: (src: string) => string, title?: string, theme?: 'light' | 'dark', subject?: string }} opts
 */
export async function notesToPrintHtml(notes, opts) {
  const timers = opts.timers || [];
  const byId = new Map(timers.map((item) => [item.id, item]));
  const parts = await Promise.all((notes || []).map(async (note) => {
    const timerLabel = timerLabelFor(note, byId);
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
    title: brandedPdfTitle(opts.title),
    meta: t("notes.exportedAt", { when: formatDateTime(new Date()), count: parts.length }),
    subject: opts.subject || coverSubject(notes, timers),
    theme: "light",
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
