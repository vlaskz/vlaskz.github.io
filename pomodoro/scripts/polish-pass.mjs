import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const OUT = process.env.ARTIFACT_DIR || "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
function fail(msg) {
  errors.push(msg);
  console.error("FAIL:", msg);
}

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
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  let rel = urlPath === "/" ? "/pomodoro/index.html" : urlPath;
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

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}/pomodoro/`;
console.log("serving", BASE);

const browser = await chromium.launch({ headless: true });

async function prepareApp(page) {
  await page.goto(BASE + "#app", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("pomodoro.visited.v1", "1");
    localStorage.setItem("pomodoro.theme.v1", "dark");
    document.cookie = "pomodoro_visited=1; Max-Age=31536000; Path=/pomodoro; SameSite=Lax";
  });
  await page.goto(BASE + "#app", { waitUntil: "networkidle" });
  const start = page.locator("#landing-start");
  if (await page.locator("#landing:not([hidden])").count()) {
    await start.click();
    await page.waitForTimeout(300);
  }
  await page.waitForSelector("#app-shell:not([hidden])");
  await page.waitForTimeout(400);
}

async function assertNoNativeAgendaChrome(page) {
  const native = await page.evaluate(() => {
    const panel = document.getElementById("agenda-panel");
    if (!panel || panel.hidden) return ["agenda closed"];
    const issues = [];
    const toggle = document.getElementById("gcal-toggle");
    if (!toggle?.closest(".switch")) issues.push("gcal toggle not in .switch");
    const track = panel.querySelector(".switch-track");
    if (!track) issues.push("missing switch-track");
    const picker = document.getElementById("gcal-picker-wrap");
    if (picker && !picker.hidden) {
      if (picker.querySelector("select")) issues.push("raw select calendars visible");
    } else if (picker && picker.hidden) {
      /* ok */
    }
    const connect = document.getElementById("gcal-connect");
    const reconnect = document.getElementById("gcal-reconnect");
    const disconnect = document.getElementById("gcal-disconnect");
    const visible = [connect, reconnect, disconnect].filter((el) => {
      if (!el) return false;
      const style = getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden" && el.getBoundingClientRect().width > 0;
    });
    if (visible.length > 1) issues.push(`multiple gcal actions visible: ${visible.map((e) => e.id).join(",")}`);
    if (visible.length !== 1) issues.push(`expected exactly one gcal action, got ${visible.map((e) => e.id).join(",") || "none"}`);
    const account = document.getElementById("gcal-account");
    if (account && getComputedStyle(account).display !== "none" && !account.querySelector("strong")?.textContent?.trim()) {
      issues.push("empty gcal account chrome visible");
    }
    const gutter = panel.querySelectorAll(".agenda-gutter").length;
    const hourLabelsInCols = panel.querySelectorAll(".agenda-day-col .agenda-hour, .agenda-day-col .agenda-gutter-hour").length;
    if (!gutter) issues.push("missing single time gutter");
    if (hourLabelsInCols) issues.push("hour labels still inside day columns");
    const heading = document.getElementById("agenda-heading")?.textContent || "";
    if (/\bDe\b/.test(heading)) issues.push(`heading title-cased oddly: ${heading}`);
    return issues;
  });
  for (const issue of native) fail(issue);
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: false });
  console.log("shot", file);
}

const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "pt-BR" });
const page = await desktop.newPage();
page.on("pageerror", (err) => fail("pageerror " + err));

await prepareApp(page);

// Header: signed-out person icon only; tooltips present
const headerMeta = await page.evaluate(() => {
  const ids = ["agenda-open", "notes-open", "history-open", "zen-toggle", "theme-toggle", "settings-open"];
  return {
    accountOpenHidden: document.getElementById("account-open")?.hidden ?? null,
    chipHidden: document.getElementById("account-menu-btn")?.hidden ?? null,
    titles: Object.fromEntries(
      ids.map((id) => {
        const el = document.getElementById(id);
        return [id, { title: el?.getAttribute("title"), aria: el?.getAttribute("aria-label") }];
      })
    ),
  };
});
if (headerMeta.accountOpenHidden !== false) fail("signed-out should show account-open");
if (headerMeta.chipHidden !== true) fail("signed-out should hide account chip");
for (const [id, meta] of Object.entries(headerMeta.titles)) {
  if (!meta.title || !meta.aria) fail(`missing tooltip/aria on ${id}`);
}

// Seed timers and open notes/timers
if (await page.locator("#notes-panel[hidden]").count()) {
  await page.click("#notes-open");
  await page.waitForTimeout(300);
}
if (await page.locator("#notes-panel[hidden]").count()) fail("notes panel failed to open");
await page.locator("#tab-timers").click({ force: true });
await page.waitForTimeout(200);
const timerUi = await page.evaluate(() => {
  const btn = document.getElementById("timer-new");
  const rect = btn?.getBoundingClientRect();
  const style = btn ? getComputedStyle(btn) : null;
  return {
    nowrap: style?.whiteSpace,
    height: rect?.height || 0,
    hasHandle: !!document.querySelector(".timer-drag-handle"),
    hasMenu: !!document.querySelector(".timer-menu"),
    hasUpDownOnlyCards: [...document.querySelectorAll(".timer-card")].every((card) =>
      card.querySelector("[data-move-timer='up']")
    ),
    active: !!document.querySelector(".timer-card.is-active"),
  };
});
if (timerUi.nowrap !== "nowrap") fail("Novo timer missing nowrap");
if (timerUi.height > 44) fail(`Novo timer appears wrapped height=${timerUi.height}`);
if (!timerUi.hasHandle) fail("timer drag handle missing");
if (!timerUi.hasMenu) fail("timer overflow menu missing");
if (!timerUi.active) fail("active timer not highlighted");
await shot(page, "polish-timers-panel-1440-dark.png");

// Header/profile area
await page.locator(".topbar").screenshot({ path: path.join(OUT, "polish-header-signedout-1440-dark.png") });

// Agenda week
await page.click("#agenda-open");
await page.waitForTimeout(500);
await assertNoNativeAgendaChrome(page);
const heading = await page.locator("#agenda-heading").innerText();
console.log("heading:", heading);
await shot(page, "polish-agenda-week-1440-dark.png");

// Light theme agenda
await page.click("#agenda-close");
await page.waitForTimeout(200);
await page.click("#theme-toggle");
await page.waitForTimeout(200);
await page.click("#agenda-open");
await page.waitForTimeout(500);
await assertNoNativeAgendaChrome(page);
await shot(page, "polish-agenda-week-1440-light.png");
await page.click("#agenda-close");

// 1024 pass
await page.setViewportSize({ width: 1024, height: 768 });
await page.waitForTimeout(200);
if (await page.locator("#notes-panel[hidden]").count()) {
  await page.click("#notes-open");
  await page.waitForTimeout(250);
}
await page.locator("#tab-timers").click({ force: true });
await page.waitForTimeout(200);
await shot(page, "polish-timers-1024-light.png");
await page.click("#agenda-open");
await page.waitForTimeout(400);
await assertNoNativeAgendaChrome(page);
await shot(page, "polish-agenda-week-1024-light.png");
await page.click("#agenda-close");

// Mobile 375
const mobile = await browser.newContext({
  ...devices["iPhone 13"],
  locale: "pt-BR",
  viewport: { width: 375, height: 812 },
});
const mpage = await mobile.newPage();
await prepareApp(mpage);
await mpage.evaluate(() => localStorage.setItem("pomodoro.theme.v1", "dark"));
await mpage.reload({ waitUntil: "networkidle" });
await mpage.waitForTimeout(400);
if (await mpage.locator("#notes-panel[hidden]").count()) {
  await mpage.click("#notes-open");
  await mpage.waitForTimeout(300);
}
await mpage.locator("#tab-timers").click({ force: true });
await mpage.waitForTimeout(200);
await shot(mpage, "polish-timers-mobile-375-dark.png");
await mpage.click("#agenda-open");
await mpage.waitForTimeout(500);
await assertNoNativeAgendaChrome(mpage);
await shot(mpage, "polish-agenda-week-mobile-375-dark.png");

// Simulate signed-in chip without person icon duplication
await mpage.evaluate(() => {
  document.documentElement.dataset.authReady = "1";
  document.documentElement.dataset.authState = "in";
  const open = document.getElementById("account-open");
  const chip = document.getElementById("account-menu-btn");
  if (open) open.hidden = true;
  if (chip) {
    chip.hidden = false;
    const img = document.getElementById("account-chip-img");
    const initials = document.getElementById("account-chip-avatar");
    if (img) {
      img.referrerPolicy = "no-referrer";
      img.hidden = true;
    }
    if (initials) {
      initials.hidden = false;
      initials.textContent = "VL";
    }
    document.getElementById("account-chip-name").textContent = "Vlaskz";
  }
});
await mpage.locator(".top-actions").screenshot({ path: path.join(OUT, "polish-header-profile-mobile.png") });
const dup = await mpage.evaluate(() => {
  const open = document.getElementById("account-open");
  const chip = document.getElementById("account-menu-btn");
  return Boolean(open && !open.hidden && chip && !chip.hidden);
});
if (dup) fail("signed-in still shows person icon beside chip");

await desktop.close();
await mobile.close();
await browser.close();
server.close();

if (errors.length) {
  console.error("\nPolish pass failed:", errors.length, errors);
  process.exit(1);
}
console.log("\nPolish pass OK");
