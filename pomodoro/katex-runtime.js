/** Lazy KaTeX loader for advanced LaTeX mode in notes. */

const KATEX_ESM = "https://cdn.jsdelivr.net/npm/katex@0.16.21/+esm";
const KATEX_CSS = "https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.css";

/** @type {Promise<any> | null} */
let katexPromise = null;
/** @type {any} */
let katexInstance = null;
let cssInjected = false;

function ensureKatexCss() {
  if (cssInjected || typeof document === "undefined") return;
  if (document.querySelector(`link[data-pomodoro-katex="1"]`)) {
    cssInjected = true;
    return;
  }
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = KATEX_CSS;
  link.dataset.pomodoroKatex = "1";
  document.head.appendChild(link);
  cssInjected = true;
}

/** @returns {Promise<any>} */
export function loadKatex() {
  ensureKatexCss();
  if (!katexPromise) {
    katexPromise = import(/* @vite-ignore */ KATEX_ESM)
      .then((mod) => {
        katexInstance = mod.default || mod;
        return katexInstance;
      })
      .catch((err) => {
        katexPromise = null;
        katexInstance = null;
        throw err;
      });
  }
  return katexPromise;
}

/** @returns {any} */
export function getLoadedKatex() {
  return katexInstance;
}

/**
 * @param {string} tex
 * @param {any} katex
 * @param {boolean} displayMode
 */
export function renderTex(tex, katex, displayMode) {
  if (!katex) return null;
  try {
    return katex.renderToString(tex, {
      throwOnError: false,
      displayMode,
      strict: "ignore",
      trust: false,
    });
  } catch {
    return null;
  }
}

/**
 * Strict KaTeX parse used to decide whether an expression is valid.
 * @param {string} tex
 * @param {any} katex
 * @param {boolean} [displayMode]
 * @returns {{ ok: boolean, error: string | null }}
 */
export function validateTex(tex, katex, displayMode = false) {
  const source = String(tex || "");
  if (!katex) return { ok: true, error: null };
  if (!source.trim()) return { ok: true, error: null };
  try {
    if (typeof katex.__parse === "function") {
      katex.__parse(source, {
        throwOnError: true,
        displayMode: Boolean(displayMode),
        strict: "ignore",
        trust: false,
      });
    } else {
      katex.renderToString(source, {
        throwOnError: true,
        displayMode: Boolean(displayMode),
        strict: "ignore",
        trust: false,
      });
    }
    return { ok: true, error: null };
  } catch (err) {
    return { ok: false, error: cleanKatexError(err) };
  }
}

/**
 * Strip KaTeX boilerplate so the UI can wrap a short reason.
 * @param {unknown} err
 */
export function cleanKatexError(err) {
  const raw = String(err?.message || err || "").trim();
  if (!raw) return "";
  return raw
    .replace(/^KaTeX parse error:\s*/i, "")
    .replace(/\s+at position \d+:?[\s\S]*$/i, "")
    .trim() || raw;
}

/**
 * Map a cleaned KaTeX error string to a stable i18n suffix.
 * @param {unknown} err
 * @returns {"unclosed"|"undefined"|"eof"|"expected"|"double"|"unknown"}
 */
export function classifyKatexError(err) {
  const raw = cleanKatexError(err).toLowerCase();
  if (!raw) return "unknown";
  if (/undefined control sequence|unknown command|unrecognized/.test(raw)) return "undefined";
  if (/double (super|sub)script/.test(raw)) return "double";
  if (
    /expected ['"`]?\}['"`]?/.test(raw) ||
    /missing ['"`]?\}['"`]?/.test(raw) ||
    /expected group after/.test(raw) ||
    /macro argument/.test(raw) ||
    /unclosed/.test(raw)
  ) {
    return "unclosed";
  }
  if (/unexpected end of input|got ['"`]?eof['"`]?|end of input/.test(raw)) return "eof";
  if (/^expected\b|got ['"`]/.test(raw)) return "expected";
  return "unknown";
}

/**
 * Find `$...$` / `$$...$$` spans in a plain-text string.
 * Skips escaped `\$`. Inline math does not cross newlines.
 * @param {string} text
 * @returns {{ start: number, end: number, tex: string, display: boolean, closed: boolean, raw: string }[]}
 */
export function scanLatexSpans(text) {
  const src = String(text || "");
  const spans = [];
  let i = 0;
  while (i < src.length) {
    if (src[i] === "\\" && src[i + 1] === "$") {
      i += 2;
      continue;
    }
    if (src[i] !== "$") {
      i += 1;
      continue;
    }
    const display = src[i + 1] === "$";
    const delim = display ? 2 : 1;
    const start = i;
    i += delim;
    const texStart = i;
    let closed = false;
    while (i < src.length) {
      if (src[i] === "\\" && src[i + 1] === "$") {
        i += 2;
        continue;
      }
      if (!display && src[i] === "\n") break;
      if (display && src[i] === "$" && src[i + 1] === "$") {
        closed = true;
        i += 2;
        break;
      }
      if (!display && src[i] === "$") {
        closed = true;
        i += 1;
        break;
      }
      i += 1;
    }
    const end = i;
    const texEnd = closed ? end - delim : end;
    const raw = src.slice(start, end);
    spans.push({
      start,
      end,
      tex: src.slice(texStart, texEnd).trim(),
      display,
      closed,
      raw,
    });
    if (!closed && !display) {
      // Continue after the newline so later inline math on the next line is found.
      continue;
    }
    if (!closed && display) break;
  }
  return spans;
}

/**
 * Pick the math span that contains the cursor or overlaps the selection.
 * @param {string} text
 * @param {number} from
 * @param {number} to
 */
export function findLatexAround(text, from, to) {
  const spans = scanLatexSpans(text);
  const a = Math.max(0, Math.min(from, to));
  const b = Math.max(from, to);
  const overlapping = spans.filter((span) => span.start < b && span.end > a);
  if (overlapping.length) return overlapping[overlapping.length - 1];
  const containing = spans.filter((span) => a >= span.start && a <= span.end);
  if (containing.length) return containing[containing.length - 1];
  return null;
}

/**
 * Detect the platform render shortcut label.
 * @param {{ platform?: string, userAgent?: string } | null} [nav]
 */
/**
 * TipTap input-rule handlers sometimes receive a post-insert range while
 * `state` is still the pre-insert document (paste / insertText). Using that
 * range with textBetween throws and blocks the later auto-convert pass.
 * @param {{ from?: number, to?: number } | null | undefined} range
 * @param {number} docSize
 */
export function isDocRangeUsable(range, docSize) {
  if (!range) return false;
  const from = Number(range.from);
  const to = Number(range.to);
  const size = Number(docSize);
  return Number.isFinite(from) && Number.isFinite(to) && Number.isFinite(size)
    && from >= 0 && to <= size && from < to;
}

export function latexShortcutLabel(nav = typeof navigator !== "undefined" ? navigator : null) {
  const platform = String(nav?.platform || "");
  const ua = String(nav?.userAgent || "");
  const mac = /Mac|iPhone|iPad|iPod/i.test(platform) || /Mac OS X|iPhone|iPad/i.test(ua);
  return mac ? "Cmd+Enter" : "Ctrl+Enter";
}
