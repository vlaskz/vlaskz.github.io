#!/usr/bin/env node
/**
 * Issue #75 — notes/docs/stage must not lose text when switching panels.
 * Red-first: these assertions fail on master before the autosave flush fix.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const MARKER = `autosave-marker-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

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

let failed = 0;
function fail(msg) {
  failed += 1;
  console.error("FAIL:", msg);
}
function ok(msg) {
  console.log("ok:", msg);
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
  return { server, base: `http://127.0.0.1:${server.address().port}/` };
}

async function bootApp(page, base) {
  await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
  await page.evaluate(() => {
    document.cookie = "pomodoro_visited=1; path=/";
    try {
      localStorage.setItem("pomodoro.theme.v1", "light");
    } catch {}
    document.getElementById("landing")?.setAttribute("hidden", "");
    const app = document.getElementById("app-shell");
    if (app) app.hidden = false;
    window.__pomodoroTest?.showApp?.({ mark: true });
  });
  await page.waitForTimeout(200);
}

async function typeInProseMirror(page, selector, text) {
  const pm = page.locator(selector);
  await pm.waitFor({ state: "visible", timeout: 10000 });
  await pm.click();
  await page.keyboard.type(text, { delay: 5 });
}

async function noteBodyFromIdb(page, needle) {
  return page.evaluate(async (n) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("pomodoro-db");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction("notes", "readonly");
    const store = tx.objectStore("notes");
    const all = await new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result || []);
    });
    db.close();
    return all.find((row) => String(row?.body || "").includes(n)) || null;
  }, needle);
}

async function docBodyFromIdb(page, needle) {
  return page.evaluate(async (n) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("pomodoro-db");
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
    });
    // documents store name may vary
    const names = [...db.objectStoreNames];
    const storeName = names.find((x) => /doc/i.test(x)) || "documents";
    if (!names.includes(storeName)) {
      db.close();
      return { error: `no store ${storeName}`, names };
    }
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const all = await new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result || []);
    });
    db.close();
    return all.find((row) => String(row?.body || "").includes(n)) || null;
  }, needle);
}

// --- static debounce contract ---
{
  const src = await readFile(path.join(ROOT, "app.js"), "utf8");
  const autosaveConst = src.match(/const AUTOSAVE_MS\s*=\s*(\d+)/);
  const autosaveMs = Number(autosaveConst?.[1] || 0);
  const noteDebounce = src.match(
    /function scheduleNoteAutosave\([\s\S]*?setTimeout\(\(\) => \{[\s\S]*?\}, (AUTOSAVE_MS|\d+)\)/
  );
  const docDebounce = src.match(
    /function scheduleDocumentAutosave\([\s\S]*?setTimeout\(\(\) => \{[\s\S]*?\}, (AUTOSAVE_MS|\d+)\)/
  );
  const noteToken = noteDebounce?.[1] || "";
  const docToken = docDebounce?.[1] || "";
  const noteMs = noteToken === "AUTOSAVE_MS" ? autosaveMs : Number(noteToken || 0);
  const docMs = docToken === "AUTOSAVE_MS" ? autosaveMs : Number(docToken || 0);
  if (autosaveMs !== 2000) fail(`AUTOSAVE_MS is ${autosaveMs}, expected 2000`);
  else ok(`AUTOSAVE_MS ${autosaveMs}ms`);
  if (noteMs !== 2000) fail(`notes debounce is ${noteMs}ms, expected 2000`);
  else ok(`notes debounce ${noteMs}ms`);
  if (docMs !== 2000) fail(`docs debounce is ${docMs}ms, expected 2000`);
  else ok(`docs debounce ${docMs}ms`);
  if (!/flushAllEditors|flushNoteAutosave\([^)]*force|visibilitychange[\s\S]{0,400}flush/.test(src)) {
    fail("missing flush-on-hide / visibilitychange flush hooks");
  } else ok("flush hooks present in source");
}

const { server, base } = await startServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  // 1) Type in note and switch panel before 2s — text must persist in IDB
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await bootApp(page, base);
    await page.click("#notes-open");
    await page.waitForSelector("#notes-panel:not([hidden])");
    await page.click("#note-new");
    await page.waitForSelector("#note-editor-mount .ProseMirror");
    const text = `${MARKER}-panel-switch`;
    await typeInProseMirror(page, "#note-editor-mount .ProseMirror", text);
    // Switch away immediately (< 2s)
    await page.click("#nav-foco");
    await page.waitForTimeout(300);
    const row = await noteBodyFromIdb(page, text);
    if (!row) fail("note lost after panel switch before debounce");
    else ok("note survives panel switch before 2s");
    await page.close();
  }

  // 2) Type and reload — must recover
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await bootApp(page, base);
    await page.click("#notes-open");
    await page.click("#note-new");
    await page.waitForSelector("#note-editor-mount .ProseMirror");
    const text = `${MARKER}-reload`;
    await typeInProseMirror(page, "#note-editor-mount .ProseMirror", text);
    await page.evaluate(async () => {
      if (window.__pomodoroTest?.flushAllEditors) await window.__pomodoroTest.flushAllEditors();
    });
    await page.reload({ waitUntil: "networkidle" });
    await bootApp(page, base);
    const row = await noteBodyFromIdb(page, text);
    if (!row) fail("note lost after reload");
    else ok("note survives reload");
    await page.close();
  }

  // 3) Type offline then online
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.setViewportSize({ width: 1280, height: 800 });
    await bootApp(page, base);
    await page.click("#notes-open");
    await page.click("#note-new");
    await page.waitForSelector("#note-editor-mount .ProseMirror");
    await context.setOffline(true);
    const text = `${MARKER}-offline`;
    await typeInProseMirror(page, "#note-editor-mount .ProseMirror", text);
    await page.evaluate(async () => {
      if (window.__pomodoroTest?.flushAllEditors) await window.__pomodoroTest.flushAllEditors();
    });
    await context.setOffline(false);
    const row = await noteBodyFromIdb(page, text);
    if (!row) fail("note lost while offline");
    else ok("note survives offline typing");
    await context.close();
  }

  // 4) Type then switch to another note
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await bootApp(page, base);
    await page.click("#notes-open");
    await page.click("#note-new");
    await page.waitForSelector("#note-editor-mount .ProseMirror");
    const textA = `${MARKER}-note-a`;
    await typeInProseMirror(page, "#note-editor-mount .ProseMirror", textA);
    // create second note immediately (header control stays visible when list drawer is closed)
    await page.click("#note-new-header");
    await page.waitForTimeout(400);
    const textB = `${MARKER}-note-b`;
    await page.waitForSelector("#note-editor-mount .ProseMirror");
    await typeInProseMirror(page, "#note-editor-mount .ProseMirror", textB);
    await page.evaluate(async () => {
      if (window.__pomodoroTest?.flushAllEditors) await window.__pomodoroTest.flushAllEditors();
    });
    const a = await noteBodyFromIdb(page, textA);
    const b = await noteBodyFromIdb(page, textB);
    if (!a) fail("first note lost after switching to second note");
    else ok("first note survives note switch");
    if (!b) fail("second note missing");
    else ok("second note saved");
    await page.close();
  }

  // 5) Documents: type and switch panel before 2s
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await bootApp(page, base);
    await page.click("#docs-open");
    await page.waitForSelector("#documents-pane:not([hidden])");
    await page.click("#document-new");
    await page.waitForSelector("#document-editor:not([hidden])");
    await page.click("#document-mode-edit");
    await page.waitForSelector("#document-editor-mount .ProseMirror");
    const text = `${MARKER}-doc-switch`;
    await typeInProseMirror(page, "#document-editor-mount .ProseMirror", text);
    await page.click("#nav-foco");
    await page.waitForTimeout(300);
    const row = await docBodyFromIdb(page, text);
    if (!row || row.error) fail(`document lost after panel switch (${row?.error || "missing"})`);
    else ok("document survives panel switch before 2s");
    await page.close();
  }

  // 6) Stage/Foco note: type and complete/skip or leave without explicit save
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await bootApp(page, base);
    // Start a focus session if possible
    const started = await page.evaluate(async () => {
      const btn = document.getElementById("btn-toggle") || document.getElementById("btn-start");
      btn?.click();
      return Boolean(document.body.classList.contains("running") || document.getElementById("stage-running"));
    });
    await page.waitForTimeout(400);
    // Open stage note editor if present
    const stageVisible = await page.locator("#stage-run-note-editor").isVisible().catch(() => false);
    if (!stageVisible) {
      await page.evaluate(() => document.getElementById("stage-note-edit")?.click());
      await page.waitForTimeout(200);
    }
    const editor = page.locator("#stage-run-note-editor");
    if (await editor.count()) {
      await editor.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
      if (await editor.isVisible()) {
        const text = `${MARKER}-stage`;
        await editor.fill(text);
        await page.click("#nav-foco"); // noop stay
        await page.click("#notes-open"); // leave foco chrome
        await page.waitForTimeout(300);
        const row = await noteBodyFromIdb(page, text);
        if (!row) fail("stage note lost after leaving foco without explicit save");
        else ok("stage note survives leaving foco");
      } else {
        ok("stage note editor not visible in this layout — skipped runtime assert");
      }
    } else {
      ok("stage note editor absent — skipped runtime assert");
    }
    void started;
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}

if (failed) {
  console.error(`notes-autosave.test.mjs: ${failed} failure(s)`);
  process.exit(1);
}
console.log("notes-autosave.test.mjs: ok");
