/** Minimal markdown → safe HTML (no external deps, XSS-safe). Optional KaTeX for $...$ / $$...$$. */

import { classifyKatexError, cleanKatexError, renderTex, validateTex } from "./katex-runtime.js";
import { t } from "./i18n.js";

const ESC = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ESC[ch] || ch);
}

function isSafeHttpUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

const NOTE_IMAGE_PATH_RE =
  /^note-image:\/\/(?:local\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpe?g|webp|gif|svg))$/i;

export function isSafeImageSrc(url) {
  const raw = String(url || "").trim();
  if (isSafeHttpUrl(raw)) return true;
  return NOTE_IMAGE_PATH_RE.test(raw);
}

function unescapeMdUrl(url) {
  return String(url || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseImageExtra(extra) {
  const out = { width: "", align: "" };
  const text = String(extra || "");
  const width = /\bwidth\s*=\s*(\d{2,4})\b/i.exec(text);
  const align = /\balign\s*=\s*(left|center|right)\b/i.exec(text);
  if (width) out.width = width[1];
  if (align) out.align = align[1].toLowerCase();
  return out;
}

function imageHtml(altEscaped, srcRaw, extra = "") {
  const src = unescapeMdUrl(srcRaw).trim();
  if (!isSafeImageSrc(src)) return escapeHtml(`![${altEscaped}](${srcRaw})`);
  const attrs = parseImageExtra(extra);
  const width = attrs.width ? ` width="${escapeHtml(attrs.width)}"` : "";
  const align = attrs.align ? ` data-align="${escapeHtml(attrs.align)}"` : "";
  const httpSrc = isSafeHttpUrl(src) ? ` src="${escapeHtml(src)}"` : "";
  return `<img class="note-image${httpSrc ? "" : " is-loading"}" data-note-image="${escapeHtml(src)}" alt="${altEscaped}"${httpSrc}${width}${align} loading="lazy" referrerpolicy="no-referrer" />`;
}

export function looksLikeStandaloneImageUrl(text) {
  const raw = unescapeMdUrl(String(text || "").trim());
  if (!isSafeHttpUrl(raw)) return false;
  try {
    return /\.(png|jpe?g|webp|gif|svg)$/i.test(new URL(raw).pathname);
  } catch {
    return false;
  }
}

/**
 * Pull math segments out before markdown escaping.
 * Supports $$display$$ and $inline$ (not escaped \$).
 * @param {string} source
 * @returns {{ text: string, math: { id: string, tex: string, display: boolean }[] }}
 */
export function extractMathSegments(source) {
  const math = [];
  let text = String(source || "");
  const push = (tex, display) => {
    const id = `@@MATH${math.length}@@`;
    math.push({ id, tex, display });
    return id;
  };

  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => push(String(tex).trim(), true));
  text = text.replace(/(^|[^\\])\$([^\n$]+?)\$/g, (_, pre, tex) => `${pre}${push(String(tex).trim(), false)}`);
  return { text, math };
}

function formatInline(text) {
  let out = escapeHtml(text);
  // bold / italic / code (order matters)
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
  // markdown images ![alt](url) or ![alt](url){width=320 align=center}
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)(?:\{([^}]*)\})?/g, (_, alt, src, extra) =>
    imageHtml(alt, src, extra)
  );
  // markdown links [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const rawHref = unescapeMdUrl(href);
    if (!isSafeHttpUrl(rawHref)) return escapeHtml(`[${label}](${href})`);
    return `<a href="${escapeHtml(rawHref)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  // autolink bare URLs (skip URLs already consumed as image src)
  out = out.replace(/(^|[\s(])(https?:\/\/[^\s<]+[^\s<.,;:!?)]*)/g, (_, pre, url) => {
    if (!isSafeHttpUrl(unescapeMdUrl(url))) return `${pre}${url}`;
    if (looksLikeStandaloneImageUrl(url) && pre !== "(") {
      return `${pre}${imageHtml("", url)}`;
    }
    return `${pre}<a href="${escapeHtml(unescapeMdUrl(url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(unescapeMdUrl(url))}</a>`;
  });
  return out;
}

/**
 * Render a small markdown subset to sanitized HTML.
 * Supported: headings, paragraphs, lists, hr, inline code/bold/italic/links.
 * Optional LaTeX when `latex` is true and a KaTeX instance is provided.
 * @param {string} source
 * @param {{ latex?: boolean, katex?: any }} [options]
 */
export function renderMarkdown(source, options = {}) {
  // Extract math whenever LaTeX mode is on, even before KaTeX finishes loading,
  // so `$E=mc^2$` never stays as raw dollars in the reading UI.
  const wantLatex = Boolean(options.latex);
  const extracted = wantLatex ? extractMathSegments(source) : { text: String(source || ""), math: [] };
  const lines = extracted.text.replace(/\r\n?/g, "\n").split("\n");
  const html = [];
  let i = 0;
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      html.push("</ul>");
      inUl = false;
    }
    if (inOl) {
      html.push("</ol>");
      inOl = false;
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      closeLists();
      i += 1;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      closeLists();
      html.push("<hr />");
      i += 1;
      continue;
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (heading) {
      closeLists();
      const level = heading[1].length;
      html.push(`<h${level}>${formatInline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    const ul = /^[-*]\s+(.+)$/.exec(trimmed);
    if (ul) {
      if (inOl) {
        html.push("</ol>");
        inOl = false;
      }
      if (!inUl) {
        html.push("<ul>");
        inUl = true;
      }
      html.push(`<li>${formatInline(ul[1])}</li>`);
      i += 1;
      continue;
    }

    const ol = /^(\d+)\.\s+(.+)$/.exec(trimmed);
    if (ol) {
      if (inUl) {
        html.push("</ul>");
        inUl = false;
      }
      if (!inOl) {
        html.push("<ol>");
        inOl = true;
      }
      html.push(`<li>${formatInline(ol[2])}</li>`);
      i += 1;
      continue;
    }

    closeLists();
    const para = [trimmed];
    i += 1;
    while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|[-*]\s|\d+\.\s|---+$)/.test(lines[i].trim())) {
      para.push(lines[i].trim());
      i += 1;
    }
    const joined = para.join(" ");
    if (para.length === 1 && looksLikeStandaloneImageUrl(joined)) {
      html.push(`<p>${imageHtml("", escapeHtml(joined.trim()))}</p>`);
    } else {
      html.push(`<p>${formatInline(joined)}</p>`);
    }
  }

  closeLists();
  let out = html.join("\n");

  for (const item of extracted.math) {
    const check = options.katex ? validateTex(item.tex, options.katex, item.display) : { ok: true, error: null };
    const rendered = options.katex && check.ok ? renderTex(item.tex, options.katex, item.display) : null;
    const invalid = Boolean(options.katex && !check.ok);
    const raw = invalid ? String(check.error || cleanKatexError(check.error) || "").trim() : "";
    const friendly = invalid ? t(`latex.error.${classifyKatexError(raw)}`) : "";
    const title = invalid
      ? ` title="${escapeHtml(raw ? t("latex.invalid", { error: `${friendly} — ${raw}` }) : friendly)}" data-latex-friendly="${escapeHtml(friendly)}"${raw ? ` data-latex-error="${escapeHtml(raw)}"` : ""}`
      : "";
    const cls = invalid ? "latex-fallback latex-invalid" : "latex-fallback";
    const fallback = item.display
      ? `<pre class="${cls}"${title}>${escapeHtml(item.tex)}</pre>`
      : `<code class="${cls}"${title}>${escapeHtml(item.tex)}</code>`;
    out = out.split(item.id).join(rendered || fallback);
  }

  return out;
}

/** @param {unknown} links */
export function normalizeLinks(links) {
  if (!Array.isArray(links)) return [];
  const out = [];
  for (const item of links) {
    if (!item || typeof item !== "object") continue;
    const title = String(item.title || "").trim().slice(0, 120);
    const url = String(item.url || "").trim();
    if (!title || !isSafeHttpUrl(url)) continue;
    out.push({ title, url });
  }
  return out;
}

export { isSafeHttpUrl };
