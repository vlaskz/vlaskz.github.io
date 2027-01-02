/**
 * Issue #95: long notes/docs/Foco text must scroll inside the reader or editor.
 * The page and outer panel stay put; the last line must become visible.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VIEWPORTS = [
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
];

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

const LONG_BODY = Array.from({ length: 200 }, (_, i) => `Linha ${i + 1} do texto longo da nota.`).join("\n\n");

function fail(msg) {
  console.error("FAIL:", msg);
  process.exitCode = 1;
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

async function openApp(page, base) {
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.setItem("pomodoro.visited.v1", "1");
    document.cookie = "pomodoro_visited=1; path=/";
  });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => window.__pomodoroTest?.showApp?.({ mark: true }));
  await page.waitForTimeout(150);
}

async function scrollAndMeasure(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { ok: false, reason: `missing ${sel}` };
    const overflowY = getComputedStyle(el).overflowY;
    el.scrollTop = el.scrollHeight;
    const last = [...el.querySelectorAll("p, li, h1, h2, h3")].at(-1) || el.lastElementChild;
    const lastRect = last?.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
    const lastVisible = el.tagName === "TEXTAREA"
      ? atEnd
      : Boolean(
          lastRect && lastRect.bottom <= box.bottom + 3 && lastRect.top < box.bottom && lastRect.bottom > box.top
        );
    return {
      ok: true,
      overflowY,
      scrollTop: el.scrollTop,
      clientH: el.clientHeight,
      scrollH: el.scrollHeight,
      lastText: (el.tagName === "TEXTAREA" ? el.value : last?.textContent || "").trim().split("\n").at(-1) || "",
      lastVisible,
      pageY: window.scrollY,
      panelScroll: document.querySelector(".notes-panel")?.scrollTop || 0,
    };
  }, selector);
}

async function assertScrolls(page, label, selector, lastNeedle) {
  const before = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    return {
      overflowY: el ? getComputedStyle(el).overflowY : "",
      scrollH: el?.scrollHeight || 0,
      clientH: el?.clientHeight || 0,
    };
  }, selector);
  assert.ok(before.scrollH > before.clientH + 8, `${label}: content should overflow (${before.scrollH} vs ${before.clientH})`);
  assert.match(before.overflowY, /auto|scroll/, `${label}: overflow-y is ${before.overflowY}`);

  const box = await page.locator(selector).boundingBox();
  assert.ok(box, `${label}: missing box`);
  await page.locator(selector).hover();
  await page.mouse.wheel(0, 1600);
  await page.waitForFunction(
    (sel) => (document.querySelector(sel)?.scrollTop || 0) > 0,
    selector,
    { timeout: 1500 }
  ).catch(() => {});

  const afterWheel = await page.evaluate((sel) => document.querySelector(sel)?.scrollTop || 0, selector);
  assert.ok(afterWheel > 0, `${label}: wheel did not move scrollTop`);

  await page.locator(selector).focus();
  await page.keyboard.press("End");
  await page.waitForTimeout(40);

  const measured = await scrollAndMeasure(page, selector);
  assert.equal(measured.ok, true, measured.reason);
  assert.ok(measured.scrollTop > 0, `${label}: scrollTop stayed 0`);
  assert.equal(measured.pageY, 0, `${label}: page scrollY leaked to ${measured.pageY}`);
  assert.equal(measured.panelScroll, 0, `${label}: notes panel scrolled`);
  assert.ok(measured.lastVisible, `${label}: last line not visible (${measured.lastText})`);
  if (lastNeedle) assert.match(measured.lastText, lastNeedle);
}

const { server, base } = await startServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  for (const viewport of VIEWPORTS) {
    const page = await browser.newPage({ viewport });
    await openApp(page, base);
    const tag = `${viewport.width}x${viewport.height}`;

    await page.evaluate(async (body) => {
      const t = window.__pomodoroTest;
      const rec = {
        id: "qa-95-note",
        title: "Longa",
        body,
        links: [],
        pinned: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
      };
      await t.putNote(rec);
      await t.openNotes();
      await t.startNoteEditor(rec, { reading: true });
    }, LONG_BODY);
    await page.waitForSelector("#note-read-preview:not([hidden])", { timeout: 10000 });
    await assertScrolls(page, `${tag} notes read`, "#note-read-preview", /Linha 200/);

    await page.evaluate(() => window.__pomodoroTest.setEditorFocus(true));
    await page.waitForTimeout(120);
    await page.evaluate(() => {
      const el = document.getElementById("note-read-preview");
      if (el) el.scrollTop = 0;
    });
    await assertScrolls(page, `${tag} notes read focus`, "#note-read-preview", /Linha 200/);
    await page.evaluate(() => window.__pomodoroTest.setEditorFocus(false));

    await page.evaluate(async () => {
      const rec = await window.__pomodoroTest.getNote("qa-95-note");
      await window.__pomodoroTest.startNoteEditor(rec, { reading: false });
    });
    await page.waitForSelector("#note-editor-mount .ProseMirror", { timeout: 15000 });
    await assertScrolls(page, `${tag} notes edit`, "#note-editor-mount .ProseMirror", /Linha 200/);

    await page.evaluate(() => window.__pomodoroTest.setEditorFocus(true));
    await page.waitForTimeout(120);
    await page.evaluate(() => {
      const el = document.querySelector("#note-editor-mount .ProseMirror");
      if (el) el.scrollTop = 0;
    });
    await assertScrolls(page, `${tag} notes edit focus`, "#note-editor-mount .ProseMirror", /Linha 200/);
    await page.evaluate(() => window.__pomodoroTest.setEditorFocus(false));

    await page.evaluate(async (body) => {
      const t = window.__pomodoroTest;
      const rec = {
        id: "qa-95-doc",
        title: "Doc longo",
        body,
        links: [],
        annotations: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
      };
      await t.putDocument(rec);
      await t.openDocuments();
      await t.startDocumentEditor(rec);
    }, LONG_BODY);
    await page.waitForSelector("#document-preview-body:not([hidden])", { timeout: 10000 });
    await assertScrolls(page, `${tag} docs read`, "#document-preview-body", /Linha 200/);

    await page.evaluate(() => window.__pomodoroTest.setEditorFocus(true));
    await page.waitForTimeout(120);
    await page.evaluate(() => {
      const el = document.getElementById("document-preview-body");
      if (el) el.scrollTop = 0;
    });
    await assertScrolls(page, `${tag} docs read focus`, "#document-preview-body", /Linha 200/);
    await page.evaluate(() => window.__pomodoroTest.setEditorFocus(false));

    await page.evaluate(() => document.getElementById("document-mode-edit")?.click());
    await page.waitForSelector("#document-editor-mount .ProseMirror", { timeout: 15000 });
    await assertScrolls(page, `${tag} docs edit`, "#document-editor-mount .ProseMirror", /Linha 200/);

    await page.close();
  }

  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await openApp(page, base);
  await page.evaluate(async (body) => {
    const t = window.__pomodoroTest;
    const timerId = localStorage.getItem("pomodoro.activeTimerId.v1");
    const rec = {
      id: "qa-95-foco",
      title: "Nota da sessão",
      body,
      links: [],
      pinned: true,
      timerId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    };
    await t.putNote(rec);
    await t.refreshCaches();
  }, LONG_BODY);
  await page.evaluate(() => document.getElementById("btn-toggle")?.click());
  await page.waitForSelector("#stage-running:not([hidden])", { timeout: 8000 });
  await page.waitForSelector("#stage-run-note-body:not([hidden])", { timeout: 8000 });
  const focoText = await page.evaluate(() => document.getElementById("stage-run-note-body")?.innerText || "");
  assert.match(focoText, /Linha 200/, "Foco reader truncated the long note");
  await assertScrolls(page, "1280x800 foco read", "#stage-run-note-body", /Linha 200/);

  await page.evaluate(() => document.getElementById("stage-note-edit")?.click());
  await page.waitForSelector("#stage-run-note-editor:not([hidden])", { timeout: 5000 });
  await assertScrolls(page, "1280x800 foco edit", "#stage-run-note-editor", /Linha 200/);
  await page.close();
} catch (err) {
  fail(err?.stack || String(err));
} finally {
  await browser.close();
  server.close();
}

if (!process.exitCode) console.log("reader-scroll.test.mjs: ok");
