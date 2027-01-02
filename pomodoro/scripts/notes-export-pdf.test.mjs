/**
 * Generate print PDFs from notes-export HTML and assert page 1 includes body text.
 * Covers single-note, subject-group, and Documents export titles.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notesToPrintHtml } from "../notes-export.js";
import { renderMarkdown } from "../markdown.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

function which(cmd) {
  const result = spawnSync("which", [cmd], { encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : "";
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.GOOGLE_CHROME,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    which("google-chrome"),
    which("chromium"),
    which("chromium-browser"),
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error("Chrome/Chromium is required to print export HTML to PDF");
}

function requirePdftotext() {
  const bin = which("pdftotext");
  if (!bin) throw new Error("pdftotext (poppler-utils) is required to read PDF page text");
  return bin;
}

function stripAutoPrint(html) {
  return html.replace(/<script>[\s\S]*?<\/script>/gi, "");
}

function render(src) {
  return renderMarkdown(src, { latex: false });
}

async function loadPlaywrightChromium() {
  try {
    const mod = await import("playwright");
    return mod.chromium;
  } catch {
    return null;
  }
}

async function htmlToPdf(html, pdfPath) {
  const printable = stripAutoPrint(html);
  const chromium = await loadPlaywrightChromium();
  if (chromium) {
    const browser = await chromium.launch({
      executablePath: findChrome(),
      headless: true,
      args: ["--no-sandbox", "--disable-gpu"],
    });
    try {
      const page = await browser.newPage();
      await page.setContent(printable, { waitUntil: "networkidle" });
      await page.pdf({ path: pdfPath, format: "A4", printBackground: true });
    } finally {
      await browser.close();
    }
    return;
  }

  const htmlPath = pdfPath.replace(/\.pdf$/i, ".html");
  fs.writeFileSync(htmlPath, printable);
  const chrome = findChrome();
  const result = spawnSync(
    chrome,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--no-pdf-header-footer",
      `--print-to-pdf=${pdfPath}`,
      `file://${htmlPath}`,
    ],
    { encoding: "utf8" }
  );
  if (result.status !== 0 || !fs.existsSync(pdfPath)) {
    throw new Error(`Chrome print-to-PDF failed: ${result.stderr || result.stdout || result.status}`);
  }
}

function pdfPageText(pdftotext, pdfPath, pageNumber) {
  const result = spawnSync(pdftotext, ["-f", String(pageNumber), "-l", String(pageNumber), "-layout", pdfPath, "-"], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(`pdftotext failed: ${result.stderr || result.status}`);
  }
  return result.stdout;
}

function pdfPageCount(pdfPath) {
  const pdfinfo = which("pdfinfo");
  if (!pdfinfo) return null;
  const result = spawnSync(pdfinfo, [pdfPath], { encoding: "utf8" });
  const match = /Pages:\s+(\d+)/.exec(result.stdout || "");
  return match ? Number(match[1]) : null;
}

const BODY_SHORT = "UNIQUEBODYSHORT page-one body";
const BODY_LONG_HEAD = "UNIQUEBODYLONGSTART first paragraph stays with the title";
const BODY_LATEX = "UNIQUEBODYLATEX energy relation";
const BODY_IMAGE = "UNIQUEBODYIMAGE figure caption";
const BODY_GROUP = "UNIQUEBODYGROUP subject export body";
const BODY_DOC = "UNIQUEBODYDOC documents export body";

const longBody = [
  BODY_LONG_HEAD,
  ...Array.from({ length: 70 }, (_, i) => `Parágrafo ${i + 1} com texto suficiente para ocupar mais de uma página impressa.`),
].join("\n\n");

const cases = [
  {
    name: "short-note",
    title: "Nota curta",
    notes: [{ id: "n-short", title: "Nota curta", body: BODY_SHORT, timerId: null, links: [] }],
    bodyMarker: BODY_SHORT,
  },
  {
    name: "long-note",
    title: "Nota longa",
    notes: [{ id: "n-long", title: "Nota longa", body: longBody, timerId: "t1", links: [] }],
    bodyMarker: BODY_LONG_HEAD,
    expectMultiPage: true,
  },
  {
    name: "latex-note",
    title: "Nota LaTeX",
    notes: [
      {
        id: "n-latex",
        title: "Nota LaTeX",
        body: `${BODY_LATEX}: $E=mc^2$ e $$\\int_0^1 x\\,dx$$`,
        timerId: null,
        links: [],
      },
    ],
    bodyMarker: BODY_LATEX,
  },
  {
    name: "image-note",
    title: "Nota com imagem",
    notes: [
      {
        id: "n-image",
        title: "Nota com imagem",
        body: `${BODY_IMAGE}\n\n![diagrama](https://example.com/diagram.png)`,
        timerId: null,
        links: [],
      },
    ],
    bodyMarker: BODY_IMAGE,
  },
  {
    name: "subject-group",
    title: "Notas filtradas — StudyOnSteroids",
    notes: [
      { id: "n-g1", title: "Limites", body: BODY_GROUP, timerId: "t1", links: [] },
      { id: "n-g2", title: "Derivadas", body: longBody, timerId: "t1", links: [] },
    ],
    timers: [{ id: "t1", name: "Cálculo", subject: "Limites" }],
    bodyMarker: BODY_GROUP,
  },
  {
    name: "documents",
    title: "Documentos — StudyOnSteroids",
    notes: [{ id: "d1", title: "Resumo", body: `${BODY_DOC}\n\n${longBody}`, timerId: "t1", links: [] }],
    timers: [{ id: "t1", name: "Cálculo", subject: "Limites" }],
    bodyMarker: BODY_DOC,
    expectMultiPage: true,
  },
];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sos-pdf-export-"));
const pdftotext = requirePdftotext();

try {
  for (const testCase of cases) {
    const html = await notesToPrintHtml(testCase.notes, {
      timers: testCase.timers || [],
      renderMarkdown: render,
      title: testCase.title,
      theme: "light",
    });
    assert.match(html, /<article class="note">/);
    assert.doesNotMatch(html, /\.note \{[^}]*break-inside:\s*avoid/);

    const pdfPath = path.join(tmp, `${testCase.name}.pdf`);
    await htmlToPdf(html, pdfPath);
    assert.ok(fs.existsSync(pdfPath), `${testCase.name}: PDF was not written`);
    assert.ok(fs.statSync(pdfPath).size > 500, `${testCase.name}: PDF is too small`);

    const page1 = pdfPageText(pdftotext, pdfPath, 1);
    assert.match(page1, new RegExp(testCase.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(
      page1,
      new RegExp(testCase.bodyMarker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      `${testCase.name}: page 1 should include body text, got:\n${page1}`
    );

    if (testCase.expectMultiPage) {
      const pages = pdfPageCount(pdfPath);
      if (pages != null) {
        assert.ok(pages >= 2, `${testCase.name}: expected a multi-page PDF, got ${pages}`);
      }
    }

    console.log(`ok ${testCase.name}`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log("notes-export-pdf ok");
console.log(`repo ${ROOT}`);
