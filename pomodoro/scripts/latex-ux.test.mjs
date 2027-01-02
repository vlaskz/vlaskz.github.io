/**
 * Issue #55: invalid LaTeX detection, span scanning, and i18n error copy.
 */
import assert from "node:assert/strict";
import {
  cleanKatexError,
  findLatexAround,
  isDocRangeUsable,
  latexShortcutLabel,
  scanLatexSpans,
  validateTex,
} from "../katex-runtime.js";
import { renderMarkdown } from "../markdown.js";
import { setLocale, t } from "../i18n.js";

function fakeKatex() {
  return {
    renderToString(tex, opts = {}) {
      if (/\\badcmd|\{$|\\frac\{[^}]*$/.test(String(tex))) {
        const err = new Error("KaTeX parse error: Expected '}', got 'EOF' at position 6: \\frac{");
        if (opts.throwOnError) throw err;
      }
      const mode = opts.displayMode ? "katex-display" : "katex";
      return `<span class="${mode}">${tex}</span>`;
    },
  };
}

{
  const spans = scanLatexSpans("Energia $E=mc^2$ e $$\\frac{a}{b}$$");
  assert.equal(spans.length, 2);
  assert.equal(spans[0].tex, "E=mc^2");
  assert.equal(spans[0].closed, true);
  assert.equal(spans[0].display, false);
  assert.equal(spans[1].display, true);
  assert.equal(spans[1].closed, true);
}

{
  const open = scanLatexSpans("veja $\\frac{a}{");
  assert.equal(open.length, 1);
  assert.equal(open[0].closed, false);
  assert.equal(open[0].tex, "\\frac{a}{");
}

{
  const escaped = scanLatexSpans("custa \\$5 e $x$");
  assert.equal(escaped.length, 1);
  assert.equal(escaped[0].tex, "x");
}

{
  const around = findLatexAround("aa $E=mc^2$ bb", 5, 5);
  assert.ok(around);
  assert.equal(around.tex, "E=mc^2");
}

{
  const katex = fakeKatex();
  assert.equal(validateTex("E=mc^2", katex, false).ok, true);
  const bad = validateTex("\\frac{a}{", katex, false);
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Expected/);
  assert.equal(cleanKatexError("KaTeX parse error: Undefined control sequence \\foo at position 1"), "Undefined control sequence \\foo");
}

{
  const html = renderMarkdown("ruim $\\frac{a}{$", { latex: true, katex: fakeKatex() });
  assert.match(html, /latex-invalid/);
  assert.match(html, /frac/);
}

{
  setLocale("pt-BR");
  assert.match(t("latex.invalid", { error: "EOF" }), /LaTeX inválido/);
  assert.match(t("latex.renderHint", { shortcut: "Ctrl+Enter" }), /Ctrl\+Enter/);
  setLocale("en");
  assert.match(t("latex.invalid", { error: "EOF" }), /Invalid LaTeX/);
  assert.match(t("latex.renderHint", { shortcut: "Cmd+Enter" }), /mobile/i);
  setLocale("es");
  assert.match(t("latex.invalid", { error: "EOF" }), /LaTeX inválido/);
  assert.match(t("latex.renderAction"), /Renderizar/);
  setLocale("pt-BR");
}

{
  assert.equal(latexShortcutLabel({ platform: "Win32", userAgent: "Windows" }), "Ctrl+Enter");
  assert.equal(latexShortcutLabel({ platform: "MacIntel", userAgent: "Mac OS X" }), "Cmd+Enter");
}

{
  assert.equal(isDocRangeUsable({ from: 1, to: 5 }, 6), true);
  assert.equal(isDocRangeUsable({ from: 5, to: 1 }, 2), false);
  assert.equal(isDocRangeUsable({ from: 1, to: 1 }, 2), false);
  assert.equal(isDocRangeUsable({ from: 1, to: 9 }, 2), false);
}

console.log("latex-ux.test.mjs: ok");
