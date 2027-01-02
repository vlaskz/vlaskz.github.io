/** Minimal markdown → safe HTML (no external deps, XSS-safe). Optional KaTeX for $...$ / $$...$$. */

import { renderTex } from "./katex-runtime.js";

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
  // markdown links [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    if (!isSafeHttpUrl(href)) return escapeHtml(`[${label}](${href})`);
    return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  // autolink bare URLs
  out = out.replace(/(^|[\s(])(https?:\/\/[^\s<]+[^\s<.,;:!?)]*)/g, (_, pre, url) => {
    if (!isSafeHttpUrl(url)) return `${pre}${url}`;
    return `${pre}<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>`;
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
    html.push(`<p>${formatInline(para.join(" "))}</p>`);
  }

  closeLists();
  let out = html.join("\n");

  for (const item of extracted.math) {
    const rendered = options.katex ? renderTex(item.tex, options.katex, item.display) : null;
    const fallback = item.display
      ? `<pre class="latex-fallback">${escapeHtml(item.tex)}</pre>`
      : `<code class="latex-fallback">${escapeHtml(item.tex)}</code>`;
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
