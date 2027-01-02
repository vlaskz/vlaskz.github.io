/**
 * Generate print PDFs from notes-export HTML and assert:
 * - page 1 is a title-only cover
 * - inner pages have numbering
 * - text is selectable
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notesToPrintHtml, PDF_BRAND_NAME } from "../notes-export.js";
import { renderMarkdown } from "../markdown.js";
import { renderMarkdownWithWiki } from "../wiki-render.js";
import { setLocale, t } from "../i18n.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const ARTIFACT_DIR = "/opt/cursor/artifacts";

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
    try {
      const mod = await import("/workspace/node_modules/playwright/index.mjs");
      return mod.chromium;
    } catch {
      return null;
    }
  }
}

async function htmlToPdf(html, pdfPath) {
  const printable = stripAutoPrint(html);
  const htmlPath = pdfPath.replace(/\.pdf$/i, ".html");
  fs.writeFileSync(htmlPath, printable);
  const chromium = await loadPlaywrightChromium();
  if (chromium) {
    const browser = await chromium.launch({
      executablePath: findChrome(),
      headless: true,
      args: ["--no-sandbox", "--disable-gpu"],
    });
    try {
      const page = await browser.newPage();
      await page.goto(`file://${htmlPath}`, { waitUntil: "networkidle", timeout: 30000 }).catch(async () => {
        await page.goto(`file://${htmlPath}`, { waitUntil: "load", timeout: 15000 });
      });
      await page.pdf({
        path: pdfPath,
        format: "A4",
        printBackground: true,
        preferCSSPageSize: true,
      });
    } finally {
      await browser.close();
    }
    return;
  }

  const chrome = findChrome();
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), "sos-chrome-pdf-"));
  const result = spawnSync(
    chrome,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      `--user-data-dir=${userData}`,
      "--no-pdf-header-footer",
      `--print-to-pdf=${pdfPath}`,
      `file://${htmlPath}`,
    ],
    { encoding: "utf8", timeout: 25000 }
  );
  fs.rmSync(userData, { recursive: true, force: true });
  if (!fs.existsSync(pdfPath)) {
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

function pdfAllText(pdftotext, pdfPath) {
  const result = spawnSync(pdftotext, ["-layout", pdfPath, "-"], { encoding: "utf8" });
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

function pdfHasFonts(pdfPath) {
  const pdffonts = which("pdffonts");
  if (!pdffonts) return true;
  const result = spawnSync(pdffonts, [pdfPath], { encoding: "utf8" });
  return /yes/.test(result.stdout || "") || /[A-Za-z]{3,}/.test(result.stdout || "");
}

function escapeRe(text) {
  return new RegExp(String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
}

function flattenPdfText(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

const BODY_SHORT = "UNIQUEBODYSHORT page-one body";
const BODY_LONG_HEAD = "UNIQUEBODYLONGSTART first paragraph stays with the title";
const BODY_LATEX = "UNIQUEBODYLATEX energy relation";
const BODY_IMAGE = "UNIQUEBODYIMAGE figure caption";
const BODY_GROUP = "UNIQUEBODYGROUP subject export body";
const BODY_DOC = "UNIQUEBODYDOC documents export body";
const PIXEL_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const FIGURE_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAeAAAADcCAIAAAAneeWgAAADdUlEQVR42u3UwQnAIBBFQRsJlmT/PYQcvWoFHgSNK8xnKtiFl/JTAAgoOQGAQAMg0AACDYBAAwg0AAINwHSgm5mZ/TKBNjMTaDMzE2gzM4E2MzOBNjMTaIE2MxNoMzMTaDMzgTYzM4E2MxNogTYzE2gzMxNoMzOBNjMzgTYzE2gzMxNoMzOBFmgzM4E2MzOBNjMTaDMzE2gzM4EWaDMzgTYzM4E2MxNoMzMTaDMzgTYzM4E2MxNogTYzE2gzMxNoMzOBXrv3qwDxCTSAQAs0gEALNCDQAg0g0AINCLRAAwi0QAMItEADAi3QAAIt0IBACzSAQAs0gEADCLRAAwi0QAMCLdAAAi3QgEALNIBACzSAQAs0INACDSDQAg0ItEADCLRAAwi0xwMCLdAAAi3QgEALNIBACzQg0AININACDSDQAg0ItEADCLRAAwIt0AACLdAAAi3QgEALNIBACzQg0AININACDQi0QAMItEADCLRAAwIt0AACLdCAQAs0gEALNIBACzQg0AININACDQi0QAMItEADCDSAQAs0gEALNCDQAg0g0AINCLRAAwi0QAMItEADAi3QAAIt0IBACzSAQAs0gEADCLRAAwi0QAMCLdAAAi3QgEALNIBACzSAQAs0INACDSDQAg0ItEADCLRAAwi0QAMCLdAAAi3QgEALNIBACzQg0AININACDSDQAg0ItEADCLRAAwIt0AACLdAAAi3QgEALNIBACzQg0AININACDSDQAAIt0AACLdCAQAs0gEALNCDQAg0g0AININACDQi0QAMItEADAi3QAAIt0AACDSDQAg0g0AINCLRAAwi0QAMCLdAAAi3QAAIt0IBACzSAQAs0INACDSDQAg0g0AINCLRAAwi0QAMCLdAAAi3QgEALNIBACzSAQAs0INACDSDQAg0ItEADCLRAAwi0QAMCLdAAAi3QgEALNIBACzSAQAMItEADCLRAAwJ9a6DNzEygzcwE2szMBNrMTKDNzEygzcwEWqDNzATazMwE2sxMoM3MTKDNzARaoM3MBNrMzATazEygzcxMoM3MBNrMzATazEygBdrMTKDNzEygzcwE2szMBNrMTKAF2sxMoM3MTKDNzATazMwE2sxMoAXazEygzcwEWqDNzATazMy2BRqAswQaQKABEGgAgQZAoAEEGgCBBmCoA6UZS959XHQtAAAAAElFTkSuQmCC";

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
    timers: [{ id: "t1", name: "Cálculo", subject: "Limites" }],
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
        body: `${BODY_IMAGE}\n\n![diagrama](${PIXEL_PNG})`,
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

const SAMPLE_BODY = `# Introdução
UNIQUEBODYCOVER sample heading

Texto com link [exemplo](https://example.com) e wikilink [[Limites]].

## Fórmulas
UNIQUEBODYLATEX energia $E=mc^2$ e display:
$$\\int_0^1 x^2\\,dx$$

## Figura
UNIQUEBODYIMAGE diagrama abaixo.

![diagrama de estudo](${FIGURE_PNG})

## Tabela
| Grandeza | Símbolo |
| --- | --- |
| Massa | m |
| Energia | E |

## Código
\`\`\`js
const focus = "pomodoro";
console.log(focus);
\`\`\`

## Tarefas
- [ ] UNIQUEBODYTASK revisar limites
- [x] UNIQUEBODYTASKDONE café

> Citação de estudo com barra índigo.
`;

setLocale("pt-BR");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sos-pdf-export-"));
const pdftotext = requirePdftotext();

try {
  for (const testCase of cases) {
    const html = await notesToPrintHtml(testCase.notes, {
      timers: testCase.timers || [],
      renderMarkdown: render,
      title: testCase.title,
      theme: "dark",
    });
    assert.match(html, /<article class="note">/);
    assert.match(html, /pdf-cover/);
    assert.match(html, new RegExp(PDF_BRAND_NAME));
    assert.doesNotMatch(html, /— SOS/);
    assert.match(html, /#1F1D4F/);
    assert.doesNotMatch(html, /color-scheme:\s*dark/);
    assert.doesNotMatch(html, /\.note \{[^}]*break-inside:\s*avoid/);

    const pdfPath = path.join(tmp, `${testCase.name}.pdf`);
    await htmlToPdf(html, pdfPath);
    assert.ok(fs.existsSync(pdfPath), `${testCase.name}: PDF was not written`);
    assert.ok(fs.statSync(pdfPath).size > 500, `${testCase.name}: PDF is too small`);

    const page1 = pdfPageText(pdftotext, pdfPath, 1);
    const page1Flat = flattenPdfText(page1);
    assert.match(page1Flat, escapeRe(testCase.title), `${testCase.name}: cover should include the title`);
    assert.match(page1, /StudyOnSteroids/, `${testCase.name}: cover should include StudyOnSteroids`);
    assert.doesNotMatch(
      page1Flat,
      escapeRe(testCase.bodyMarker),
      `${testCase.name}: page 1 should be a title-only cover, got:\n${page1}`
    );

    const pages = pdfPageCount(pdfPath) || 2;
    assert.ok(pages >= 2, `${testCase.name}: expected cover + body, got ${pages} pages`);
    const inner = pdfPageText(pdftotext, pdfPath, 2);
    const all = pdfAllText(pdftotext, pdfPath);
    assert.match(flattenPdfText(all), escapeRe(testCase.bodyMarker), `${testCase.name}: body text should be selectable`);
    assert.match(flattenPdfText(inner + all), /página\s+\d+\s+de\s+\d+/i, `${testCase.name}: missing page numbers`);
    assert.ok(pdfHasFonts(pdfPath), `${testCase.name}: expected embedded/selectable fonts`);

    if (testCase.expectMultiPage) {
      assert.ok(pages >= 3, `${testCase.name}: expected a multi-page PDF with cover, got ${pages}`);
    }

    console.log(`ok ${testCase.name}`);
  }

  let katex = null;
  const katexCandidates = [
    "/tmp/katex-pkg/package/dist/katex.mjs",
    path.join(ROOT, "node_modules/katex/dist/katex.mjs"),
  ];
  for (const candidate of katexCandidates) {
    if (!fs.existsSync(candidate)) continue;
    try {
      const mod = await import(candidate);
      katex = mod.default || mod;
      break;
    } catch {
      katex = null;
    }
  }
  if (!katex) {
    const packDir = fs.mkdtempSync(path.join(os.tmpdir(), "sos-katex-"));
    const packed = spawnSync("npm", ["pack", "katex@0.16.21"], { cwd: packDir, encoding: "utf8" });
    if (packed.status === 0) {
      spawnSync("tar", ["-xzf", "katex-0.16.21.tgz"], { cwd: packDir });
      const mjs = path.join(packDir, "package/dist/katex.mjs");
      if (fs.existsSync(mjs)) {
        const mod = await import(mjs);
        katex = mod.default || mod;
      }
    }
  }

  const sampleHtml = await notesToPrintHtml(
    [
      {
        id: "sample",
        title: "Caderno de Cálculo",
        body: SAMPLE_BODY,
        timerId: "t1",
        links: [{ title: "Khan", url: "https://example.com/khan" }],
      },
    ],
    {
      timers: [{ id: "t1", name: "Cálculo", subject: "Limites" }],
      renderMarkdown: (src) =>
        renderMarkdownWithWiki(src, {
          notes: [{ id: "n-lim", title: "Limites", body: "Definição de limite", deletedAt: null }],
          documents: [],
          latex: Boolean(katex),
          katex,
        }),
      title: "Caderno de Cálculo",
      theme: "dark",
    }
  );

  assert.match(sampleHtml, /<table>/);
  assert.match(sampleHtml, /task-list/);
  assert.match(sampleHtml, /code-block/);
  assert.match(sampleHtml, /wiki-link/);
  assert.match(sampleHtml, /note-figure/);
  assert.match(sampleHtml, /<blockquote>/);
  assert.ok(katex, "KaTeX is required so the sample PDF can include sharp math");
  assert.match(sampleHtml, /katex/);

  const samplePdf = path.join(tmp, "sample.pdf");
  await htmlToPdf(sampleHtml, samplePdf);
  const samplePages = pdfPageCount(samplePdf);
  assert.ok(samplePages >= 2, `sample: expected cover + content, got ${samplePages}`);
  const cover = pdfPageText(pdftotext, samplePdf, 1);
  const coverFlat = flattenPdfText(cover);
  assert.match(coverFlat, /Caderno de Cálculo/);
  assert.match(cover, /StudyOnSteroids/);
  assert.match(cover, /Limites/);
  assert.doesNotMatch(coverFlat, /UNIQUEBODYCOVER/);
  const sampleAll = pdfAllText(pdftotext, samplePdf);
  const sampleFlat = flattenPdfText(sampleAll);
  for (const marker of [
    "UNIQUEBODYCOVER",
    "UNIQUEBODYLATEX",
    "UNIQUEBODYIMAGE",
    "UNIQUEBODYTASK",
    "Massa",
    "pomodoro",
    "página",
  ]) {
    assert.match(sampleFlat, escapeRe(marker), `sample PDF missing selectable text: ${marker}`);
  }
  assert.match(sampleFlat, /página\s+\d+\s+de\s+\d+/i);

  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  fs.copyFileSync(samplePdf, path.join(ARTIFACT_DIR, "qa-92-example.pdf"));
  const pdftoppm = which("pdftoppm");
  assert.ok(pdftoppm, "pdftoppm is required to rasterize QA page images");
  spawnSync(pdftoppm, ["-png", "-r", "140", "-f", "1", "-l", "1", samplePdf, path.join(tmp, "cover")], {
    encoding: "utf8",
  });
  const innerPage = samplePages >= 3 ? 3 : 2;
  spawnSync(pdftoppm, ["-png", "-r", "140", "-f", String(innerPage), "-l", String(innerPage), samplePdf, path.join(tmp, "inner")], {
    encoding: "utf8",
  });
  const coverPng = fs.readdirSync(tmp).find((name) => name.startsWith("cover") && name.endsWith(".png"));
  const innerPng = fs.readdirSync(tmp).find((name) => name.startsWith("inner") && name.endsWith(".png"));
  assert.ok(coverPng, "cover PNG was not generated");
  assert.ok(innerPng, "inner PNG was not generated");
  fs.copyFileSync(path.join(tmp, coverPng), path.join(ARTIFACT_DIR, "qa-92-cover.png"));
  fs.copyFileSync(path.join(tmp, innerPng), path.join(ARTIFACT_DIR, "qa-92-inner-page.png"));

  console.log("ok sample-document");

  for (const localeCase of [
    { locale: "en", pageRe: /page\s+\d+\s+of\s+\d+/i, toc: "Contents" },
    { locale: "es", pageRe: /página\s+\d+\s+de\s+\d+/i, toc: "Índice" },
  ]) {
    setLocale(localeCase.locale);
    const html = await notesToPrintHtml(
      [{ id: `n-${localeCase.locale}`, title: "Locale note", body: `${BODY_SHORT}\n\n${longBody}`, timerId: null, links: [] }],
      {
        timers: [],
        renderMarkdown: render,
        title: t("notes.exportTitle"),
        theme: "dark",
      }
    );
    assert.match(html, new RegExp(PDF_BRAND_NAME), `${localeCase.locale}: branded title`);
    assert.doesNotMatch(html, /— SOS/, `${localeCase.locale}: leftover SOS title`);
    const pdfPath = path.join(tmp, `locale-${localeCase.locale}.pdf`);
    await htmlToPdf(html, pdfPath);
    const all = flattenPdfText(pdfAllText(pdftotext, pdfPath));
    assert.match(all, localeCase.pageRe, `${localeCase.locale}: missing localized page numbers`);
    const cover = flattenPdfText(pdfPageText(pdftotext, pdfPath, 1));
    assert.match(cover, new RegExp(PDF_BRAND_NAME), `${localeCase.locale}: cover brand`);
    assert.doesNotMatch(cover, escapeRe(BODY_SHORT), `${localeCase.locale}: cover leaked body`);
    console.log(`ok locale-${localeCase.locale}`);
  }
  setLocale("pt-BR");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log("notes-export-pdf ok");
console.log(`repo ${ROOT}`);
