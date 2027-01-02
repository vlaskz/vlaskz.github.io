/**
 * Issue #55: invalid LaTeX detection, span scanning, and i18n error copy.
 */
import assert from "node:assert/strict";
import {
  classifyKatexError,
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
      if (/\\badcmd/.test(String(tex))) {
        const err = new Error("KaTeX parse error: Undefined control sequence \\badcmd at position 1: \\badcmd");
        if (opts.throwOnError) throw err;
      }
      if (/\{$|\\frac\{[^}]*$/.test(String(tex))) {
        const err = new Error(
          "KaTeX parse error: Unexpected end of input in a macro argument, expected '}' at end of input: \\frac{a}{"
        );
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
  assert.match(bad.error, /macro argument|Expected|end of input/i);
  assert.equal(cleanKatexError("KaTeX parse error: Undefined control sequence \\foo at position 1"), "Undefined control sequence \\foo");
  assert.equal(classifyKatexError(bad.error), "unclosed");
  assert.equal(classifyKatexError("Undefined control sequence \\foo"), "undefined");
  assert.equal(classifyKatexError("Unexpected end of input"), "eof");
  assert.equal(classifyKatexError("Double superscript"), "double");
  assert.equal(classifyKatexError("Expected group after '^'"), "unclosed");
}

{
  const html = renderMarkdown("ruim $\\frac{a}{$", { latex: true, katex: fakeKatex() });
  assert.match(html, /latex-invalid/);
  assert.match(html, /frac/);
  assert.match(html, /data-latex-friendly=/);
  assert.match(html, /Chave ou grupo não fechado|Unclosed brace/);
}

{
  setLocale("pt-BR");
  assert.match(t("latex.invalid", { error: "EOF" }), /LaTeX inválido/);
  assert.equal(t("latex.error.unclosed"), "Chave ou grupo não fechado.");
  assert.equal(t("latex.error.undefined"), "Comando LaTeX desconhecido.");
  assert.match(t("latex.renderHint", { shortcut: "Ctrl+Enter" }), /Ctrl\+Enter/);
  setLocale("en");
  assert.match(t("latex.invalid", { error: "EOF" }), /Invalid LaTeX/);
  assert.equal(t("latex.error.unclosed"), "Unclosed brace or group.");
  assert.match(t("latex.renderHint", { shortcut: "Cmd+Enter" }), /mobile/i);
  setLocale("es");
  assert.match(t("latex.invalid", { error: "EOF" }), /LaTeX inválido/);
  assert.equal(t("latex.error.unclosed"), "Llave o grupo sin cerrar.");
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
