#!/usr/bin/env node
/**
 * Issue #73: editable editor area must be ≥70% of viewport (normal)
 * and ≥90% in focus mode, across required viewports, light+dark.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VIEWPORTS = [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 768, height: 1024 },
  { width: 375, height: 812 },
];
const THEMES = ["light", "dark"];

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

async function measure(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { ok: false, reason: `missing ${sel}` };
    const r = el.getBoundingClientRect();
    const area = Math.max(0, r.width) * Math.max(0, r.height);
    const vp = window.innerWidth * window.innerHeight;
    const pageScroll =
      document.documentElement.scrollHeight > window.innerHeight + 2 ||
      document.body.scrollHeight > window.innerHeight + 2;
    return {
      ok: true,
      width: r.width,
      height: r.height,
      area,
      vp,
      ratio: vp ? area / vp : 0,
      pageScroll,
      theme: document.documentElement.getAttribute("data-theme"),
      focus: document.body.classList.contains("editor-focus"),
    };
  }, selector);
}

async function openNoteEditor(page) {
  await page.evaluate(async () => {
    document.cookie = "pomodoro_visited=1; path=/";
    const landing = document.getElementById("landing");
    const app = document.getElementById("app-shell");
    if (landing) landing.hidden = true;
    if (app) app.hidden = false;
    if (window.__pomodoroTest?.showApp) window.__pomodoroTest.showApp({ mark: true });
  });
  await page.waitForTimeout(200);
  await page.evaluate(() => document.getElementById("notes-open")?.click());
  await page.waitForSelector("#notes-panel:not([hidden])", { timeout: 8000 });
  await page.click("#note-new");
  await page.waitForSelector("#note-editor:not([hidden])", { timeout: 8000 });
  await page.waitForSelector("#note-editor-mount .ProseMirror", { timeout: 10000 });
  await page.waitForTimeout(250);
}

async function openDocEditor(page) {
  await page.evaluate(() => document.getElementById("docs-open")?.click());
  await page.waitForSelector("#documents-pane:not([hidden])", { timeout: 8000 });
  await page.click("#document-new");
  await page.waitForSelector("#document-editor:not([hidden])", { timeout: 8000 });
  await page.evaluate(() => document.getElementById("document-mode-edit")?.click());
  await page.waitForSelector("#document-editor-mount .ProseMirror", { timeout: 10000 });
  await page.waitForTimeout(250);
}

const { server, base } = await startServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

const results = [];

try {
  for (const theme of THEMES) {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: vp,
        colorScheme: theme,
      });
      const page = await context.newPage();
      await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
      await page.evaluate((t) => {
        document.documentElement.setAttribute("data-theme", t);
        try {
          localStorage.setItem("pomodoro.theme.v1", t);
          localStorage.setItem("pomodoro.listsDrawer.v1", "0");
          localStorage.setItem("pomodoro.metaDrawer.v1", "0");
          localStorage.setItem("pomodoro.editorFocus.v1", "0");
        } catch {}
      }, theme);

      await openNoteEditor(page);
      await page.evaluate(() => {
        document.body.classList.remove("lists-drawer-open", "meta-drawer-open", "editor-focus");
        window.__pomodoroTest?.syncEditorChrome?.();
      });
      let m = await measure(page, "#note-editor-mount .ProseMirror");
      results.push({ kind: "notes-normal", theme, ...vp, ...m });
      if (!m.ok) fail(`notes normal missing editor @${vp.width}x${vp.height} ${theme}`);
      else if (m.ratio < 0.7) fail(`notes normal ratio ${m.ratio.toFixed(3)} < 0.70 @${vp.width}x${vp.height} ${theme}`);
      if (m.pageScroll) fail(`notes normal page scroll @${vp.width}x${vp.height} ${theme}`);

      await page.evaluate(() => {
        document.body.classList.add("editor-focus");
        window.__pomodoroTest?.syncEditorChrome?.();
      });
      // Prefer API if exposed
      await page.evaluate(() => {
        if (window.__pomodoroTest?.setEditorFocus) window.__pomodoroTest.setEditorFocus(true);
        else document.body.classList.add("editor-focus");
      });
      await page.waitForTimeout(150);
      m = await measure(page, "#note-editor-mount .ProseMirror");
      results.push({ kind: "notes-focus", theme, ...vp, ...m });
      if (!m.ok) fail(`notes focus missing editor @${vp.width}x${vp.height} ${theme}`);
      else if (m.ratio < 0.9) fail(`notes focus ratio ${m.ratio.toFixed(3)} < 0.90 @${vp.width}x${vp.height} ${theme}`);

      await page.evaluate(() => {
        if (window.__pomodoroTest?.setEditorFocus) window.__pomodoroTest.setEditorFocus(false);
        else document.body.classList.remove("editor-focus");
      });

      await openDocEditor(page);
      await page.evaluate(() => {
        document.body.classList.remove("lists-drawer-open", "meta-drawer-open", "editor-focus");
      });
      m = await measure(page, "#document-editor-mount .ProseMirror");
      results.push({ kind: "docs-normal", theme, ...vp, ...m });
      if (!m.ok) fail(`docs normal missing editor @${vp.width}x${vp.height} ${theme}`);
      else if (m.ratio < 0.7) fail(`docs normal ratio ${m.ratio.toFixed(3)} < 0.70 @${vp.width}x${vp.height} ${theme}`);
      if (m.pageScroll) fail(`docs normal page scroll @${vp.width}x${vp.height} ${theme}`);

      await page.evaluate(() => {
        if (window.__pomodoroTest?.setEditorFocus) window.__pomodoroTest.setEditorFocus(true);
        else document.body.classList.add("editor-focus");
      });
      await page.waitForTimeout(150);
      m = await measure(page, "#document-editor-mount .ProseMirror");
      results.push({ kind: "docs-focus", theme, ...vp, ...m });
      if (!m.ok) fail(`docs focus missing editor @${vp.width}x${vp.height} ${theme}`);
      else if (m.ratio < 0.9) fail(`docs focus ratio ${m.ratio.toFixed(3)} < 0.90 @${vp.width}x${vp.height} ${theme}`);

      await context.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

console.log(
  JSON.stringify(
    results.map((r) => ({
      kind: r.kind,
      theme: r.theme,
      vp: `${r.width}x${r.height}`,
      ratio: Number(r.ratio?.toFixed?.(3) ?? r.ratio),
      pageScroll: r.pageScroll,
    })),
    null,
    2
  )
);

if (!process.exitCode) console.log("editor-viewport ok");
