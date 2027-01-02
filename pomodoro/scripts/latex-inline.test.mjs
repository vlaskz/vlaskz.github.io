/**
 * Regression for #56: inline `$E=mc^2$` must become a TipTap math node
 * INSIDE the surrounding paragraph (not an orphaned sibling TipTap drops).
 */
import assert from "node:assert/strict";
import { extractMathSegments, renderMarkdown } from "../markdown.js";
import { mathMarkdownToHtml } from "../notes-editor.js";

function fakeMarked(md) {
  // Mimic marked: wrap non-empty text in a paragraph.
  const text = String(md || "").trim();
  if (!text) return "";
  return `<p>${text}</p>\n`;
}

function fakeKatex() {
  return {
    renderToString(tex, opts = {}) {
      const mode = opts.displayMode ? "katex-display" : "katex";
      return `<span class="${mode}">${tex}</span>`;
    },
  };
}

{
  const { text, math } = extractMathSegments("Energia $E=mc^2$ e $$\\frac{a}{b}$$");
  assert.equal(math.length, 2);
  assert.ok(math.some((m) => m.tex === "E=mc^2" && m.display === false));
  assert.ok(math.some((m) => m.tex.includes("frac") && m.display === true));
  assert.ok(!/\$E=mc/.test(text), "inline dollars should be extracted from source text");
}

{
  const html = renderMarkdown("Energia $E=mc^2$", { latex: true, katex: fakeKatex() });
  assert.match(html, /katex/);
  assert.match(html, /E=mc\^2/);
  assert.doesNotMatch(html, /\$E=mc\^2\$/);
}

{
  // Even without KaTeX loaded, latex mode must not leave raw $...$ in reading HTML.
  const html = renderMarkdown("Energia $E=mc^2$", { latex: true, katex: null });
  assert.doesNotMatch(html, /\$E=mc\^2\$/);
  assert.match(html, /latex-fallback|E=mc/);
}

{
  const html = mathMarkdownToHtml("Energia $E=mc^2$ e mais", {
    enabled: true,
    parseMarkdown: fakeMarked,
  });
  assert.match(html, /data-math-inline/);
  assert.match(html, /data-tex="E=mc\^2"/);
  // Critical: inline math must live inside the paragraph, not after </p>.
  assert.match(
    html,
    /<p>[^<]*<span data-math-inline="" data-tex="E=mc\^2"><\/span>[^<]*<\/p>/
  );
  assert.doesNotMatch(html, /<\/p>\s*<span data-math-inline/);
}

{
  const html = mathMarkdownToHtml("Antes\n\n$$\\frac{a}{b}$$\n\nDepois", {
    enabled: true,
    parseMarkdown: (md) =>
      String(md)
        .split(/\n{2,}/)
        .filter(Boolean)
        .map((block) => `<p>${block.trim()}</p>`)
        .join(""),
  });
  assert.match(html, /data-math-block/);
  assert.match(html, /data-tex="\\frac\{a\}\{b\}"/);
}

console.log("latex-inline.test.mjs: ok");
