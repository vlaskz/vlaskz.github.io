#!/usr/bin/env node
/**
 * Issue #96 — Foco idle: 3-column layout, shortcuts, start from subjects.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import {
  currentStreak,
  focusMinutesInRange,
  formatHoursMinutes,
  lastCompletedFocus,
  sequencePreview,
} from "../foco-idle.js";
import { assertLocaleParity, setLocale, t } from "../i18n.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = process.env.ARTIFACT_DIR || "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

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

{
  const missing = assertLocaleParity();
  for (const [loc, keys] of Object.entries(missing)) {
    assert.equal(keys.length, 0, `${loc} missing ${keys.join(",")}`);
  }
  setLocale("pt-BR");
  assert.equal(t("stage.startFocus"), "Começar foco");
  assert.equal(t("idle.libraryTitle"), "Notas e documentos");
  setLocale("en");
  assert.equal(t("stage.startFocus"), "Start focus");
  setLocale("es");
  assert.equal(t("stage.startFocus"), "Empezar foco");
  setLocale("pt-BR");
  ok("i18n idle strings");
}

{
  const today = new Date();
  const iso = (d) => d.toISOString();
  const sessions = [
    {
      type: "foco",
      status: "concluida",
      end: iso(today),
      actualDurationMs: 25 * 60000,
      timerId: "t1",
      subject: "Cálculo",
    },
    {
      type: "pausa_curta",
      status: "concluida",
      end: iso(today),
      actualDurationMs: 5 * 60000,
      timerId: "t1",
    },
  ];
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const totals = focusMinutesInRange(sessions, key, key);
  assert.equal(totals.count, 1);
  assert.equal(Math.round(totals.minutes), 25);
  assert.equal(currentStreak(sessions, key), 1);
  assert.equal(lastCompletedFocus(sessions).subject, "Cálculo");
  assert.equal(formatHoursMinutes(85), "1h 25min");
  assert.equal(sequencePreview({ focus: 25, shortBreak: 5, longBreak: 15, sessionsUntilLong: 2, noBreak: false }).length, 4);
  ok("idle stats helpers");
}

{
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  if (html.includes('id="btn-pick-subject"')) fail("Escolher matéria button should be gone");
  else ok("pick subject removed");
  if (!html.includes('id="foco-idle-subjects"') || !html.includes('id="foco-idle-library"')) fail("3-column idle missing");
  else ok("3-column markup present");
  if (!html.includes('id="btn-toggle"') || !html.includes("shortcut.space")) fail("CTA shortcut missing");
  else ok("CTA shortcut present");
  if (html.includes("QUICK START") || html.includes("DURATION OF THIS SESSION")) fail("old all-caps idle labels remain");
  else ok("no old all-caps idle labels");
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
      localStorage.setItem("pomodoro.visited.v1", "1");
      localStorage.setItem("pomodoro.locale.v1", "pt-BR");
    } catch {}
    document.documentElement.dataset.theme = "light";
    document.getElementById("landing")?.setAttribute("hidden", "");
    const app = document.getElementById("app-shell");
    if (app) app.hidden = false;
    window.__pomodoroTest?.showApp?.({ mark: true });
    window.__pomodoroTest?.applyLocale?.("pt-BR");
  });
  await page.waitForTimeout(350);
}

async function seed(page) {
  return page.evaluate(async () => {
    const api = window.__pomodoroTest;
    const stamp = api.nowIso();
    const calc = {
      ...api.createDefaultTimerRecord({ id: api.createId() }),
      name: "Cálculo",
      subject: "Cálculo",
      color: "#3b5bdb",
      createdAt: stamp,
      updatedAt: stamp,
    };
    const phys = {
      ...api.createDefaultTimerRecord({ id: api.createId() }),
      name: "Física",
      subject: "Física",
      color: "#0ca678",
      createdAt: stamp,
      updatedAt: stamp,
    };
    await api.putTimer(calc);
    await api.putTimer(phys);
    await api.putNote({
      id: api.createId(),
      sessionId: null,
      timerId: calc.id,
      title: "Limites",
      body: "Revisar limites laterais e continuidade.",
      links: [],
      pinned: true,
      createdAt: stamp,
      updatedAt: stamp,
      deletedAt: null,
    });
    await api.putDocument({
      id: api.createId(),
      timerId: calc.id,
      title: "Lista 3",
      body: "Exercícios de derivadas.",
      pinned: false,
      createdAt: stamp,
      updatedAt: stamp,
      deletedAt: null,
    });
    const end = new Date();
    const start = new Date(end.getTime() - 25 * 60000);
    await api.putSession({
      id: api.createId(),
      type: "foco",
      start: start.toISOString(),
      end: end.toISOString(),
      plannedDurationMs: 25 * 60000,
      actualDurationMs: 25 * 60000,
      status: "concluida",
      label: "Limites",
      timerId: calc.id,
      subject: "Cálculo",
      updatedAt: stamp,
      deletedAt: null,
    });
    await api.refreshCaches();
    await api.selectActiveTimer(calc.id, { reset: true, applySettings: true });
    api.renderStudyStage();
    return { calcId: calc.id, physId: phys.id };
  });
}

const { server, base } = await startServer();
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "pt-BR" });
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (err) => pageErrors.push(String(err)));

try {
  await bootApp(page, base);
  const ids = await seed(page);
  await page.waitForTimeout(250);

  const layout = await page.evaluate(() => {
    const subjects = document.getElementById("foco-idle-subjects");
    const start = document.getElementById("stage-avulso");
    const library = document.getElementById("foco-idle-library");
    const pick = document.getElementById("btn-pick-subject");
    const cta = document.getElementById("btn-toggle");
    const custom = document.getElementById("session-plan-custom-toggle");
    return {
      subjectsVisible: subjects && getComputedStyle(subjects).display !== "none",
      startVisible: start && getComputedStyle(start).display !== "none",
      libraryVisible: library && getComputedStyle(library).display !== "none",
      pick: Boolean(pick),
      cta: cta?.textContent || "",
      customWidth: custom ? custom.getBoundingClientRect().width : 0,
      startWidth: start ? start.getBoundingClientRect().width : 0,
      ctaWidth: cta ? cta.getBoundingClientRect().width : 0,
      hintTop: document.querySelector(".foco-idle-hint")?.getBoundingClientRect().top || 0,
      ctaBottom: cta ? cta.getBoundingClientRect().bottom : 0,
      subjects: [...document.querySelectorAll("[data-idle-timer]")].map((el) => el.textContent),
      notes: document.getElementById("foco-idle-library-list")?.textContent || "",
      today: document.getElementById("idle-stat-today-value")?.textContent || "",
      sessions: document.getElementById("idle-stat-sessions-value")?.textContent || "",
      overflow: document.documentElement.scrollHeight - window.innerHeight,
    };
  });

  if (!layout.subjectsVisible || !layout.startVisible || !layout.libraryVisible) fail("desktop idle is not 3 columns");
  else ok("desktop 3 columns visible");
  if (layout.pick) fail("Escolher matéria still in DOM");
  else ok("single CTA, no pick subject");
  if (!/Começar foco/.test(layout.cta) || !/Espaço/.test(layout.cta)) fail(`CTA missing label/shortcut: ${layout.cta}`);
  else ok("CTA shows Começar foco + Espaço");
  if (layout.customWidth > layout.startWidth * 0.6) fail("Personalizar is still a full-width button");
  else ok("customize is compact");
  if (layout.ctaWidth < layout.startWidth * 0.7) fail(`Começar foco is not the large CTA: ${layout.ctaWidth} of ${layout.startWidth}`);
  else ok("Começar foco spans the start card");
  if (layout.hintTop < layout.ctaBottom - 1) fail("shortcut hint is not under the CTA");
  else ok("shortcut hint sits under the CTA");
  if (!layout.subjects.some((s) => /Física/.test(s))) fail("subjects column missing Física");
  else ok("subjects column lists matérias");
  if (!/Limites/.test(layout.notes)) fail("library missing pinned note");
  else ok("library shows subject notes");
  if (!/25/.test(layout.today) && !/min/.test(layout.today)) fail(`today hours not real: ${layout.today}`);
  else ok(`today hours ${layout.today}`);
  if (layout.sessions !== "1") fail(`sessions today expected 1, got ${layout.sessions}`);
  else ok("sessions today from real log");
  if (layout.overflow > 2) fail(`page scroll on idle desktop: ${layout.overflow}`);
  else ok("no page scroll on desktop idle");

  await page.click(`[data-idle-timer="${ids.physId}"]`);
  await page.waitForTimeout(150);
  const selected = await page.evaluate(() => window.__pomodoroTest.getActiveTimerId());
  if (selected !== ids.physId) fail("clicking subject did not select it");
  else ok("click selects subject");

  await page.keyboard.press("]");
  await page.waitForTimeout(100);
  await page.keyboard.press("2");
  await page.waitForTimeout(100);
  const plan = await page.evaluate(() => window.__pomodoroTest.getSessionPlan());
  if (plan.focus !== 50 || plan.shortBreak !== 10) fail(`duration shortcut 2 failed: ${JSON.stringify(plan)}`);
  else ok("shortcut 2 selects 50/10");

  await page.keyboard.press("g");
  const goalFocused = await page.evaluate(() => document.activeElement?.id === "task-label");
  if (!goalFocused) fail("G did not focus the goal");
  else ok("G focuses goal");
  await page.keyboard.type("Prova amanhã");
  await page.keyboard.press("Escape");
  await page.locator("#btn-toggle").focus();

  await page.keyboard.press("?");
  await page.waitForTimeout(100);
  if (await page.locator("#shortcuts-sheet:not([hidden])").count() !== 1) fail("? did not open cheat sheet");
  else ok("? opens cheat sheet");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  if (await page.locator("#shortcuts-sheet[hidden]").count() !== 1) fail("Esc did not close cheat sheet");
  else ok("Esc closes cheat sheet");

  await page.keyboard.press("c");
  await page.waitForTimeout(80);
  if (await page.locator("#session-plan-custom:not([hidden])").count() !== 1) fail("C did not open customize popover");
  else ok("C opens customize popover");
  await page.keyboard.press("Escape");

  await page.click(`[data-idle-timer="${ids.calcId}"]`);
  await page.waitForTimeout(100);
  await page.keyboard.press("Space");
  await page.waitForTimeout(250);
  const running = await page.evaluate(() => {
    const idle = document.getElementById("stage-idle");
    const stage = document.getElementById("stage-running");
    return { idleHidden: Boolean(idle?.hidden), runningVisible: stage && !stage.hidden };
  });
  if (!running.runningVisible || !running.idleHidden) fail("Space did not start focus from idle");
  else ok("Space starts focus after choosing subject");

  if (pageErrors.length) fail(`page errors: ${pageErrors.join(" | ")}`);
  else ok("no page errors");

  await page.screenshot({ path: path.join(OUT, "qa-96-test-running.png") });
} catch (err) {
  fail(err instanceof Error ? err.stack || err.message : String(err));
} finally {
  await browser.close();
  server.close();
}

if (failed) {
  console.error(`foco-idle.test failed: ${failed}`);
  process.exit(1);
}
console.log("foco-idle.test ok");
