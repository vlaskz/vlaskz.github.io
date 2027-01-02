/**
 * Issue #98 follow-up: unmodified letter shortcuts must not swallow
 * browser chords such as Ctrl+R, Ctrl+Shift+R, Ctrl+F, Ctrl+L, or Ctrl+T.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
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
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.setItem("pomodoro.visited.v1", "1");
    document.cookie = "pomodoro_visited=1; path=/";
  });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(() => window.__pomodoroTest?.showApp?.({ mark: true }));
  await page.waitForTimeout(150);

  const chords = [
    { key: "r", ctrlKey: true },
    { key: "R", ctrlKey: true, shiftKey: true },
    { key: "r", metaKey: true },
    { key: "R", metaKey: true, shiftKey: true },
    { key: "f", ctrlKey: true },
    { key: "l", ctrlKey: true },
    { key: "t", ctrlKey: true },
    { key: "F5" },
  ];

  const results = await page.evaluate((list) => {
    return list.map((init) => {
      const event = new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true });
      document.dispatchEvent(event);
      return { init, prevented: event.defaultPrevented };
    });
  }, chords);

  for (const row of results) {
    assert.equal(row.prevented, false, `browser chord was intercepted: ${JSON.stringify(row.init)}`);
  }

  const plain = await page.evaluate(() => {
    const event = new KeyboardEvent("keydown", { key: "r", bubbles: true, cancelable: true });
    document.dispatchEvent(event);
    return event.defaultPrevented;
  });
  assert.equal(plain, true, "plain R should still reset the phase");

  console.log("shortcut-modifiers.test.mjs: ok");
} catch (err) {
  console.error(err?.stack || err);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
