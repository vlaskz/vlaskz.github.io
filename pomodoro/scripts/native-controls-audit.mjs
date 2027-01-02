/**
 * Audit visible modals/panels for raw native date/select/fieldset chrome.
 * Usage: node pomodoro/scripts/native-controls-audit.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const OUT = process.env.ARTIFACT_DIR || "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

function contentType(file) {
  if (file.endsWith(".html")) return "text/html; charset=utf-8";
  if (file.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (file.endsWith(".css")) return "text/css; charset=utf-8";
  if (file.endsWith(".webmanifest")) return "application/manifest+json";
  if (file.endsWith(".svg")) return "image/svg+xml";
  if (file.endsWith(".png")) return "image/png";
  if (file.endsWith(".woff2")) return "font/woff2";
  return "application/octet-stream";
}

const server = http.createServer((req, res) => {
  let rel = decodeURIComponent((req.url || "/").split("?")[0]);
  if (rel === "/") rel = "/pomodoro/index.html";
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.join(ROOT, rel.replace(/^\//, ""));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end("not found");
    return;
  }
  res.writeHead(200, { "Content-Type": contentType(file), "Cache-Control": "no-store" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}/pomodoro/`;

async function prep(page) {
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("pomodoro.visited.v1", "1");
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  if (await page.locator("#landing:not([hidden])").count()) await page.click("#landing-start");
  await page.waitForSelector("#app-shell:not([hidden])");
}

async function auditVisible(page, label) {
  return page.evaluate((label) => {
    const issues = [];
    const roots = [
      document.getElementById("schedule-modal"),
      document.getElementById("settings-panel"),
      document.getElementById("import-modal"),
      document.getElementById("auth-modal"),
      document.getElementById("notes-panel"),
      document.getElementById("history-panel"),
      document.getElementById("agenda-panel"),
      document.getElementById("ui-dialog-host"),
    ].filter(Boolean);

    const isShown = (el) => {
      if (!el || el.hidden) return false;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };

    for (const root of roots) {
      if (!isShown(root)) continue;
      root.querySelectorAll("input[type='datetime-local'], input[type='date'], input[type='time']").forEach((el) => {
        if (isShown(el)) issues.push(`${label}:${root.id || "root"} native ${el.type}#${el.id || "?"}`);
      });
      root.querySelectorAll("select").forEach((el) => {
        if (!isShown(el)) return;
        issues.push(`${label}:${root.id || "root"} native select#${el.id || "?"}`);
      });
      root.querySelectorAll("input[type='checkbox'], input[type='radio']").forEach((el) => {
        if (!isShown(el)) return;
        if (el.closest(".switch")) return;
        const style = getComputedStyle(el);
        const appearance = String(style.appearance || style.webkitAppearance || "");
        if (appearance === "none") return;
        issues.push(
          `${label}:${root.id || "root"} native ${el.type}#${el.id || "?"} appearance=${appearance || "auto"}`
        );
      });
      root.querySelectorAll("fieldset").forEach((el) => {
        if (!isShown(el)) return;
        const border = getComputedStyle(el).borderTopWidth;
        if (parseFloat(border) > 0) issues.push(`${label}:${root.id || "root"} raw fieldset#${el.id || el.className || "?"}`);
      });
    }
    return issues;
  }, label);
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "pt-BR" });
await prep(page);
const all = [];

await page.evaluate(() => window.__pomodoroTest?.openAgenda?.());
await page.waitForTimeout(200);
await page.evaluate(() =>
  window.__pomodoroTest?.openScheduleModal?.({
    startsAt: new Date(),
    endsAt: new Date(Date.now() + 25 * 60000),
  })
);
await page.waitForTimeout(200);
all.push(...(await auditVisible(page, "schedule")));
await page.evaluate(() => {
  window.__pomodoroTest?.closeScheduleModal?.();
  window.__pomodoroTest?.closeAgenda?.();
  const agenda = document.getElementById("agenda-panel");
  if (agenda) agenda.hidden = true;
  const overlay = document.getElementById("panel-overlay");
  if (overlay) overlay.hidden = true;
});

await page.evaluate(() => document.getElementById("settings-open")?.click());
await page.waitForTimeout(200);
all.push(...(await auditVisible(page, "settings")));
await page.evaluate(() => document.getElementById("settings-close")?.click());

await page.evaluate(() => document.getElementById("account-open")?.click());
await page.waitForTimeout(200);
all.push(...(await auditVisible(page, "auth")));
await page.evaluate(() => document.getElementById("auth-close")?.click());

await page.evaluate(() => {
  document.getElementById("notes-open")?.click();
  document.getElementById("tab-notes")?.click();
  document.getElementById("note-new")?.click();
});
await page.waitForTimeout(500);
all.push(...(await auditVisible(page, "notes")));

const report = { generatedAt: new Date().toISOString(), issues: all };
const outJson = path.join(OUT, "native-controls-audit.json");
const outMd = path.join(OUT, "native-controls-audit.md");
fs.writeFileSync(outJson, JSON.stringify(report, null, 2));
fs.writeFileSync(
  outMd,
  `# Native controls audit\n\n${all.length ? all.map((i) => `- ${i}`).join("\n") : "- none"}\n`
);
console.log(all.length ? all.join("\n") : "OK none");
console.log("wrote", outJson);

await browser.close();
server.close();
if (all.length) process.exit(1);
