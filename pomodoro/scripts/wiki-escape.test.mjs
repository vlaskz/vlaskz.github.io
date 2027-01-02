/**
 * Issue #89: escaped wikilinks must render as literal [[Title]] and survive
 * serialize/reload without multiplying backslashes. Unescaped [[Title]] stays a link.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import {
  parseWikiLinks,
  replaceWikiLinks,
  restoreWikiLinksAfterTurndown,
  stashEscapedWikiLiterals,
} from "../obsidian-parse.js";
import { renderMarkdownWithWiki } from "../wiki-render.js";
import { notesToPrintHtml } from "../notes-export.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

{
  assert.equal(parseWikiLinks("See [[Wiki]]").length, 1);
  assert.equal(parseWikiLinks("See \\[[Wiki]]").length, 0);
  assert.equal(parseWikiLinks("See \\[\\[Wiki\\]\\]").length, 0);
  assert.equal(replaceWikiLinks("Hello \\[[Wiki]]", (l) => `LINK:${l.title}`), "Hello [[Wiki]]");
  assert.equal(replaceWikiLinks("Hello \\[\\[Wiki\\]\\]", (l) => `LINK:${l.title}`), "Hello [[Wiki]]");
  assert.equal(replaceWikiLinks("Hello [[Wiki]]", (l) => `LINK:${l.title}`), "Hello LINK:Wiki");
  assert.equal(replaceWikiLinks("Keep \\* stars and \\[[Wiki]]", (l) => l.title), "Keep \\* stars and [[Wiki]]");
  assert.equal(restoreWikiLinksAfterTurndown("Hello \\[\\[Wiki\\]\\]"), "Hello [[Wiki]]");
  assert.equal(restoreWikiLinksAfterTurndown("Hello \\[[Wiki]]"), "Hello \\[[Wiki]]");
  const stashed = stashEscapedWikiLiterals("Hello \\[\\[Wiki\\]\\] and [[Live]]");
  assert.equal(stashed.items.length, 1);
  assert.equal(stashed.items[0].literal, "[[Wiki]]");
  assert.match(stashed.text, /\[\[Live\]\]/);
}

{
  const docs = [{ id: "d1", title: "Wiki", body: "alvo", deletedAt: null }];
  const escapedHtml = renderMarkdownWithWiki("Hello \\[\\[Wiki\\]\\]", { notes: [], documents: docs });
  assert.match(escapedHtml, /\[\[Wiki\]\]/);
  assert.doesNotMatch(escapedHtml, /\\\[/);
  assert.doesNotMatch(escapedHtml, /wiki-link/);
  const shortHtml = renderMarkdownWithWiki("Hello \\[[Wiki]]", { notes: [], documents: docs });
  assert.match(shortHtml, /\[\[Wiki\]\]/);
  assert.doesNotMatch(shortHtml, /wiki-link/);
  const linkHtml = renderMarkdownWithWiki("Hello [[Wiki]]", { notes: [], documents: docs });
  assert.match(linkHtml, /wiki-link/);
  assert.match(linkHtml, /d1/);
}

{
  const docs = [{ id: "d1", title: "Wiki", body: "alvo", deletedAt: null }];
  const html = await notesToPrintHtml(
    [{ id: "n1", title: "Nota", body: "Hello \\[\\[Wiki\\]\\] e [[Wiki]]", pinned: false, links: [] }],
    {
      timers: [],
      renderMarkdown: (src) => renderMarkdownWithWiki(src, { notes: [], documents: docs }),
    }
  );
  assert.match(html, /\[\[Wiki\]\]/);
  assert.doesNotMatch(html, /\\\[\\\[Wiki\\\]\\\]/);
  assert.match(html, /wiki-link/);
}

async function startServer() {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      let rel = decodeURIComponent(url.pathname);
      if (rel === "/" || rel === "") rel = "/index.html";
      const file = path.join(ROOT, rel.replace(/^\//, ""));
      if (!file.startsWith(ROOT)) {
        res.writeHead(403);
        res.end("forbidden");
        return;
      }
      const data = await readFile(file);
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end("missing");
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return { server, base: `http://127.0.0.1:${port}/` };
}

const { server, base } = await startServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    document.cookie = "pomodoro_visited=1; path=/";
    window.__pomodoroTest?.showApp?.({ mark: true });
  });
  await page.waitForTimeout(200);
  await page.evaluate(() => document.getElementById("docs-open")?.click());
  await page.waitForSelector("#documents-pane:not([hidden])", { timeout: 8000 });
  await page.evaluate(() => document.getElementById("document-new")?.click());
  await page.waitForSelector("#document-editor:not([hidden])", { timeout: 8000 });
  await page.evaluate(() => document.getElementById("document-mode-edit")?.click());
  await page.waitForSelector("#document-editor-mount .ProseMirror", { timeout: 20000 });

  async function roundtrip(source, times = 5) {
    return page.evaluate(
      async ({ md, n }) => {
        const mod = await import("./notes-editor.js");
        let current = md;
        const saves = [];
        for (let i = 0; i < n; i += 1) {
          mod.setMarkdown(current);
          current = mod.getMarkdown();
          saves.push(current);
        }
        const text = document.querySelector("#document-editor-mount .ProseMirror")?.innerText || "";
        return { saves, text, last: current };
      },
      { md: source, n: times }
    );
  }

  const linkTrip = await roundtrip("Hello [[Wiki]]");
  assert.equal(linkTrip.last, "Hello [[Wiki]]");
  assert.ok(linkTrip.saves.every((s) => s === "Hello [[Wiki]]"));
  assert.match(linkTrip.text, /\[\[Wiki\]\]/);

  const shortTrip = await roundtrip("Hello \\[[Wiki]]");
  assert.equal(shortTrip.last, "Hello \\[[Wiki]]");
  assert.ok(shortTrip.saves.every((s) => s === "Hello \\[[Wiki]]"));
  assert.equal(shortTrip.text.includes("\\"), false);
  assert.match(shortTrip.text, /\[\[Wiki\]\]/);

  const fullTrip = await roundtrip("Hello \\[\\[Wiki\\]\\]");
  assert.equal(fullTrip.last, "Hello \\[[Wiki]]");
  assert.ok(fullTrip.saves.every((s) => s === "Hello \\[[Wiki]]"));
  assert.equal(fullTrip.text.includes("\\"), false);
  assert.match(fullTrip.text, /\[\[Wiki\]\]/);

  await page.evaluate(async () => {
    const mod = await import("./notes-editor.js");
    mod.setMarkdown("Hello \\[\\[Wiki\\]\\]\n\nSee [[Wiki]]");
    const body = mod.getMarkdown();
    document.getElementById("document-body").value = body;
    document.getElementById("document-mode-read")?.click();
  });
  await page.waitForTimeout(250);
  const readText = await page.evaluate(() => document.getElementById("document-preview-body")?.innerText || "");
  const readHtml = await page.evaluate(() => document.getElementById("document-preview-body")?.innerHTML || "");
  assert.match(readText, /\[\[Wiki\]\]/);
  assert.equal(readText.includes("\\["), false);
  assert.match(readHtml, /wiki-link|wiki-link-unresolved/);

  const noteTrip = await page.evaluate(async () => {
    document.getElementById("notes-open")?.click();
    document.getElementById("note-new")?.click();
    return true;
  });
  assert.equal(noteTrip, true);
  await page.waitForSelector("#note-editor-mount .ProseMirror", { timeout: 15000 });
  const notesSaved = await page.evaluate(async () => {
    const mod = await import("./notes-editor.js");
    let current = "Nota \\[\\[Wiki\\]\\] e [[Wiki]]";
    for (let i = 0; i < 4; i += 1) {
      mod.setMarkdown(current);
      current = mod.getMarkdown();
    }
    return current;
  });
  assert.equal(notesSaved, "Nota \\[[Wiki]] e [[Wiki]]");

  await page.close();
} finally {
  await browser.close();
  server.close();
}

console.log("wiki-escape.test.mjs: ok");
