/** Lazy KaTeX loader for advanced LaTeX mode in notes. */

const KATEX_ESM = "https://cdn.jsdelivr.net/npm/katex@0.16.21/+esm";
const KATEX_CSS = "https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.css";

/** @type {Promise<any> | null} */
let katexPromise = null;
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
      .then((mod) => mod.default || mod)
      .catch((err) => {
        katexPromise = null;
        throw err;
      });
  }
  return katexPromise;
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
