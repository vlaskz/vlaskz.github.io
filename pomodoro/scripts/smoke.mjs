import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.POMODORO_URL || "http://127.0.0.1:8765/pomodoro/";
const OUT = process.env.ARTIFACT_DIR || "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

const errors = [];
const consoleErrors = [];

function fail(msg) {
  errors.push(msg);
  console.error("FAIL:", msg);
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: true });
  console.log("shot", file);
  return file;
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 820 },
  locale: "pt-BR",
});
const page = await context.newPage();
page.on("pageerror", (err) => consoleErrors.push(String(err)));
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});

// Fresh visitor -> landing
await context.clearCookies();
await page.goto(BASE, { waitUntil: "networkidle" });
await page.evaluate(() => {
  localStorage.clear();
  sessionStorage.clear();
});
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(400);
const landingVisible = await page.locator("#landing:not([hidden])").count();
if (!landingVisible) fail("expected landing for first visit");
await shot(page, "landing-desktop.png");

await page.click("#landing-start");
await page.waitForTimeout(300);
if (await page.locator("#app-shell:not([hidden])").count() !== 1) fail("Começar agora should open app");
const visited = await page.evaluate(() => localStorage.getItem("pomodoro.visited.v1"));
if (visited !== "1") fail("visited flag not set");

await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(500);
if (await page.locator("#app-shell:not([hidden])").count() !== 1) fail("returning visit should skip landing");

// Side panel defaults open on desktop; capture closed then open.
if (await page.locator("#notes-panel:not([hidden])").count() === 1) {
  await page.click("#notes-open");
  await page.waitForTimeout(300);
}
if (await page.locator("#notes-panel[hidden]").count() !== 1) fail("notes panel should close");
await shot(page, "app-notes-closed.png");

await page.click("#notes-open");
await page.waitForTimeout(400);
if (await page.locator("#notes-panel:not([hidden])").count() !== 1) fail("notes panel should open");
const timerText = await page.locator("#timers-pane").innerText();
if (!/Geral/i.test(timerText)) fail("default Geral timer missing");
await shot(page, "app-notes-open.png");

// Notes view: ensure notes pane is active before creating a note.
if (await page.locator("#tab-notes").isVisible()) {
  await page.click("#tab-notes");
  await page.waitForTimeout(200);
} else {
  await page.evaluate(() => {
    document.getElementById("tab-notes")?.click();
  });
  await page.waitForTimeout(200);
}
if (await page.locator("#notes-pane:not([hidden])").count() !== 1) fail("notes tab should show notes pane");

await page.click("#note-new");
await page.waitForTimeout(1200);
const editor = page.locator(".rich-editor, #note-raw-markdown:not([hidden])");
if ((await editor.count()) < 1) fail("notes editor did not mount");
await page.fill("#note-title", "Nota de teste");
const hasToolbar = await page.locator("#note-toolbar button[data-command='bold']").count();
if (!hasToolbar) fail("toolbar missing");
await page.evaluate(() => document.querySelector("#note-toolbar button[data-command='bold']")?.click());
await page.keyboard.type("Texto em negrito e ");
await page.evaluate(() => document.querySelector("#note-toolbar button[data-command='bulletList']")?.click());
await page.keyboard.type("item um");
await page.keyboard.press("Enter");
await page.keyboard.type("item dois");
await shot(page, "editor-toolbar.png");

// reorder via move buttons
await page.evaluate(() => document.querySelector("#note-toolbar button[data-command='moveUp']")?.click());
await page.waitForTimeout(200);
await shot(page, "editor-reorder.png");

await page.evaluate(() => document.querySelector('#note-editor button[type="submit"]')?.click());
await page.waitForTimeout(500);

// Auth modal
await page.click("#account-open");
await page.waitForTimeout(300);
if (await page.locator("#auth-modal:not([hidden])").count() !== 1) fail("auth modal");
await shot(page, "auth-modal.png");
await page.click("#auth-close");

// Settings / alerts
await page.click("#settings-open");
await page.waitForTimeout(300);
await page.locator('[data-settings-section="alerts"]').click({ force: true });
await page.waitForTimeout(200);
if (await page.locator("#setting-focus-sound").count() !== 1) fail("alert settings missing");
if (await page.locator('#setting-focus-sound').isVisible() !== true) fail("alert settings section not visible");
await shot(page, "alert-settings.png");
await page.click("#settings-close");

// Zen
await page.click("#zen-toggle", { force: true });
await page.waitForTimeout(400);
const zen = await page.evaluate(() => document.body.classList.contains("zen-mode"));
if (!zen) fail("zen mode not active");
await shot(page, "zen-mode.png");
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

// Phase gradient screenshots
await page.evaluate(() => {
  document.documentElement.dataset.phase = "focus";
  document.documentElement.style.setProperty("--phase-progress", "0.55");
});
await shot(page, "gradient-focus-dark.png");
await page.click("#theme-toggle");
await page.waitForTimeout(200);
await shot(page, "gradient-focus-light.png");
await page.evaluate(() => {
  document.documentElement.dataset.phase = "shortBreak";
});
await shot(page, "gradient-break-light.png");
await page.click("#theme-toggle");
await page.waitForTimeout(200);
await page.evaluate(() => {
  document.documentElement.dataset.phase = "shortBreak";
});
await shot(page, "gradient-break-dark.png");

// Title while running briefly
await page.locator("#btn-toggle").click({ force: true });
await page.waitForTimeout(1200);
const title = await page.title();
if (!/⏱|⏸/.test(title)) fail(`unexpected title ${title}`);
if (await page.locator("#btn-pause:not([hidden])").count()) {
  await page.locator("#btn-pause").click({ force: true });
} else {
  await page.keyboard.press("Space");
}

// Timer name dedupe: duplicate "Cálculo" collapses to one rail entry
{
  const before = await page.evaluate(async () => {
    const t = window.__pomodoroTest;
    const stamp = t.nowIso();
    await t.putTimer({
      ...t.createDefaultTimerRecord({ id: t.createId() }),
      name: "Cálculo",
      subject: "Cálculo",
      createdAt: stamp,
      updatedAt: stamp,
    });
    await t.putTimer({
      ...t.createDefaultTimerRecord({ id: t.createId() }),
      name: "Calculo",
      subject: "Calculo",
      createdAt: stamp,
      updatedAt: stamp,
    });
    await t.putTimer({
      ...t.createDefaultTimerRecord({ id: t.createId() }),
      name: "Cálculo",
      subject: "Cálculo",
      createdAt: stamp,
      updatedAt: stamp,
    });
    await t.refreshCaches();
    const names = t.getTimersCache().map((row) => row.name);
    return names;
  });
  const calc = before.filter((n) => /c[aá]lculo/i.test(n));
  if (calc.length !== 1) fail(`expected 1 Cálculo after dedupe, got ${calc.length}: ${before.join(",")}`);
  console.log("dedupe ok", before.join("|"));
}

// SW version
const swVersion = await page.evaluate(async () => {
  if (!("serviceWorker" in navigator)) return null;
  const regs = await navigator.serviceWorker.getRegistrations();
  if (!regs.length) return "none";
  const res = await fetch("sw.js", { cache: "no-store" });
  const text = await res.text();
  const m = text.match(/pomodoro-v\d+/);
  return m ? m[0] : "unknown";
});
console.log("sw", swVersion);
if (!/^pomodoro-v\d+$/.test(String(swVersion || ""))) fail(`unexpected sw version ${swVersion}`);
console.log("sw ok", swVersion);

// Mobile viewport
const mobile = await browser.newContext({
  ...devices["iPhone 13"],
  locale: "pt-BR",
});
const mpage = await mobile.newPage();
mpage.on("pageerror", (err) => consoleErrors.push("mobile:" + err));
await mpage.goto(BASE + "#app", { waitUntil: "networkidle" });
await mpage.evaluate(() => {
  localStorage.setItem("pomodoro.visited.v1", "1");
});
await mpage.reload({ waitUntil: "networkidle" });
await mpage.waitForTimeout(400);
await shot(mpage, "landing-or-app-mobile.png");
if (await mpage.locator("#tabbar-notas").isVisible()) {
  await mpage.click("#tabbar-notas");
} else {
  await mpage.click("#notes-open");
}
await mpage.waitForTimeout(400);
await shot(mpage, "mobile-notes-drawer.png");
await mpage.goto(BASE, { waitUntil: "networkidle" });
await mpage.evaluate(() => {
  localStorage.clear();
});
await mpage.reload({ waitUntil: "networkidle" });
await mpage.waitForTimeout(400);
await shot(mpage, "landing-mobile.png");

await mobile.close();
await browser.close();

const filtered = consoleErrors.filter(
  (e) =>
    !/favicon/i.test(e) &&
    !/Download the React DevTools/i.test(e) &&
    !/Failed to load resource: the server responded with a status of 404/i.test(e)
);
if (filtered.length) {
  console.log("console errors:", filtered.slice(0, 20));
  fail(`console errors: ${filtered.slice(0, 5).join(" | ")}`);
}

if (errors.length) {
  console.error("\nSmoke failed with", errors.length, "errors");
  process.exit(1);
}
console.log("\nSmoke OK");
