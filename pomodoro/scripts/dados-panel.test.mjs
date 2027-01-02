#!/usr/bin/env node
/**
 * Issue #79 — Dados panel: grouped export/import, preview, roundtrip.
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { parseImportText, buildExportPayload } from "../session-io.js";
import { summarizeImport, parseImportFile, EXPORT_GROUPS } from "../dados-panel.js";
import { setLocale } from "../i18n.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const OUT = process.env.ARTIFACT_DIR || "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

setLocale("pt-BR");

let failed = 0;
function fail(msg) {
  failed += 1;
  console.error("FAIL:", msg);
}
function ok(msg) {
  console.log("ok:", msg);
}

{
  const html = fs.readFileSync(path.join(ROOT, "pomodoro/index.html"), "utf8");
  if (html.includes('id="export-json"') || html.includes('id="import-open"') || html.includes('id="import-modal"')) {
    fail("legacy export/import toolbar still in HTML");
  } else ok("legacy toolbar removed");
  if (!html.includes('id="dados-modal"') || !html.includes('id="dados-open"')) fail("Dados panel missing");
  else ok("Dados panel present");
  if (!html.includes("dados.group.notes") && !html.includes('id="dados-groups"')) fail("export groups host missing");
  else ok("export groups host present");
  if (html.includes('id="note-export-pdf"') === false) fail("per-note PDF control disappeared unexpectedly");
  else ok("per-item note export stays outside Dados panel");
}

{
  assert.equal(EXPORT_GROUPS.map((g) => g.id).join(","), "notes,docs,sessions,backup");
  const payload = buildExportPayload(
    [
      {
        id: "s1",
        type: "foco",
        start: "2027-01-02T10:00:00.000Z",
        end: "2027-01-02T10:25:00.000Z",
        plannedDurationMs: 1500000,
        actualDurationMs: 1500000,
        status: "concluida",
        label: "Cálculo",
        timerId: "t1",
        subject: "Cálculo",
        updatedAt: "2027-01-02T10:25:00.000Z",
        deletedAt: null,
      },
    ],
    {
      notes: [
        {
          id: "n1",
          sessionId: "s1",
          timerId: "t1",
          title: "Derivadas",
          body: "f'(x)",
          links: [],
          pinned: false,
          createdAt: "2027-01-02T10:00:00.000Z",
          updatedAt: "2027-01-02T10:25:00.000Z",
          deletedAt: null,
        },
      ],
      timers: [
        {
          id: "t1",
          name: "Cálculo",
          subject: "Cálculo",
          color: "#6f4cb0",
          icon: "book",
          focusSeconds: 1500,
          shortBreakSeconds: 300,
          longBreakSeconds: 900,
          longBreakEvery: 4,
          sortOrder: 0,
          archived: false,
          createdAt: "2027-01-02T10:00:00.000Z",
          updatedAt: "2027-01-02T10:00:00.000Z",
          deletedAt: null,
        },
      ],
      documents: [{ id: "d1", title: "Lista", body: "corpo" }],
      scheduled: [{ id: "a1", title: "Bloco", startsAt: "2027-01-02T10:00:00.000Z", endsAt: "2027-01-02T10:25:00.000Z" }],
    }
  );
  const parsed = parseImportText(JSON.stringify(payload));
  assert.equal(parsed.sessions[0].id, "s1");
  assert.equal(parsed.notes[0].id, "n1");
  assert.equal(parsed.documents[0].id, "d1");
  assert.equal(parsed.scheduled[0].id, "a1");
  const summary = summarizeImport(parsed, {
    sessions: [{ id: "s1" }],
    notes: [],
    timers: parsed.timers,
    documents: [],
    scheduled: [],
  });
  assert.equal(summary.sessions.duplicates, 1);
  assert.equal(summary.notes.fresh, 1);
  ok("JSON backup is additive and preview counts duplicates");
}

{
  const file = new File(["{}"], "not-a-backup.json", { type: "application/json" });
  try {
    await parseImportFile(file);
    fail("invalid json should throw");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg) fail("empty error for invalid json");
    else ok("invalid json yields a human error");
  }
}

function contentType(file) {
  if (file.endsWith(".html")) return "text/html; charset=utf-8";
  if (file.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (file.endsWith(".css")) return "text/css; charset=utf-8";
  if (file.endsWith(".webmanifest")) return "application/manifest+json";
  if (file.endsWith(".svg")) return "image/svg+xml";
  if (file.endsWith(".png")) return "image/png";
  if (file.endsWith(".woff2")) return "font/woff2";
  if (file.endsWith(".json")) return "application/json";
  return "application/octet-stream";
}

const server = createServer((req, res) => {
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
const BASE = `http://127.0.0.1:${server.address().port}/pomodoro/`;

async function prep(page, { theme = "light", locale = "pt-BR" } = {}) {
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.evaluate(
    ({ theme, locale }) => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("pomodoro.visited.v1", "1");
      localStorage.setItem("pomodoro.theme.v1", theme);
      localStorage.setItem("pomodoro.locale.v1", locale);
    },
    { theme, locale }
  );
  await page.reload({ waitUntil: "networkidle" });
  if (await page.locator("#landing:not([hidden])").count()) await page.click("#landing-start");
  await page.waitForSelector("#app-shell:not([hidden])");
}

async function seed(page) {
  await page.evaluate(async () => {
    const t = window.__pomodoroTest;
    const now = t.nowIso();
    await t.putTimer({
      ...t.createDefaultTimerRecord(),
      id: "timer-calc",
      name: "Cálculo",
      subject: "Cálculo",
    });
    await t.putSession({
      id: "sess-1",
      type: "foco",
      start: "2027-01-02T10:00:00.000Z",
      end: "2027-01-02T10:25:00.000Z",
      plannedDurationMs: 1500000,
      actualDurationMs: 1500000,
      status: "concluida",
      label: "Derivadas",
      timerId: "timer-calc",
      subject: "Cálculo",
      updatedAt: now,
      deletedAt: null,
    });
    await t.putNote({
      id: "note-1",
      sessionId: "sess-1",
      timerId: "timer-calc",
      title: "Derivadas",
      body: "A derivada de x^2 é 2x.",
      links: [],
      pinned: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    await t.putDocument({
      id: "doc-1",
      title: "Lista 1",
      body: "# Lista 1\n\nExercício 1",
      filename: "lista-1.md",
      timerId: "timer-calc",
      annotations: [],
      links: [],
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    await t.putScheduled({
      id: "sch-1",
      timerId: "timer-calc",
      subject: "Cálculo",
      title: "Revisar derivadas",
      startsAt: "2027-01-02T14:00:00.000Z",
      endsAt: "2027-01-02T14:25:00.000Z",
      noteId: "note-1",
      links: [],
      status: "planned",
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    await t.refreshCaches();
  });
}

async function snapshot(page) {
  return page.evaluate(async () => {
    const t = window.__pomodoroTest;
    await t.refreshCaches();
    const sessions = (await t.getAllScheduled()) && null;
    void sessions;
    return {
      sessions: (await import("/pomodoro/db.js").then((m) => m.getAllSessions())).map((s) => s.id).sort(),
      notes: (await import("/pomodoro/db.js").then((m) => m.getAllNotes())).map((n) => ({ id: n.id, title: n.title, body: n.body })),
      documents: t.getDocumentsCache().map((d) => ({ id: d.id, title: d.title, body: d.body })),
      scheduled: (await t.getAllScheduled()).map((s) => s.id).sort(),
    };
  });
}

async function openDados(page) {
  await page.evaluate(() => {
    document.getElementById("history-panel").hidden = false;
    document.getElementById("panel-overlay").hidden = false;
    document.getElementById("dados-open")?.click();
  });
  await page.waitForSelector("#dados-modal:not([hidden])");
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: false });
  console.log("shot", file);
}

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 820 },
    locale: "pt-BR",
    acceptDownloads: true,
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  await prep(page);
  await seed(page);

  await openDados(page);
  const groups = await page.locator(".dados-group h3").allTextContents();
  if (groups.join("|") !== "Minhas notas|Meus documentos|Histórico de sessões|Tudo (backup)") {
    fail(`groups not intent-based: ${groups.join("|")}`);
  } else ok("export groups follow user intent");
  if (await page.locator("#dados-modal >> text=Exportar esta nota").count()) fail("per-item export leaked into Dados");
  const desc = await page.locator('.dados-group[data-group="notes"] .dados-format-desc').textContent();
  if (!/Obsidian/i.test(desc || "")) fail(`notes default description missing: ${desc}`);
  else ok("format is secondary with a one-line description");

  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  if (await page.locator("#dados-modal:not([hidden])").count()) fail("Esc did not close Dados");
  else ok("Esc closes Dados");

  await openDados(page);
  const downloadPromise = page.waitForEvent("download");
  await page.click('.dados-group[data-group="backup"] [data-export-group="backup"]');
  const download = await downloadPromise;
  const backupPath = path.join(OUT, "qa-79-roundtrip-backup.json");
  await download.saveAs(backupPath);
  const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
  if (!backup.sessions?.some((s) => s.id === "sess-1")) fail("backup missing session");
  if (!backup.notes?.some((n) => n.id === "note-1")) fail("backup missing note");
  if (!backup.documents?.some((d) => d.id === "doc-1")) fail("backup missing document");
  if (!backup.scheduled?.some((s) => s.id === "sch-1")) fail("backup missing scheduled block");
  else ok("backup JSON includes sessions, notes, documents, agenda");

  await page.evaluate(async () => {
    const db = await import("/pomodoro/db.js");
    await db.replaceSessions([]);
    await db.replaceNotes([]);
    await db.replaceDocuments([]);
    await db.replaceScheduled([]);
    await window.__pomodoroTest.refreshCaches();
  });
  const emptied = await snapshot(page);
  if (emptied.notes.length || emptied.documents.length || emptied.sessions.length) fail("wipe before reimport failed");

  await page.click("#dados-tab-import");
  await page.setInputFiles("#dados-file", backupPath);
  await page.waitForSelector("#dados-preview:not([hidden])");
  const preview = await page.locator("#dados-preview-text").textContent();
  if (!/nota/i.test(preview || "") || !/duplicado/i.test(preview || "")) fail(`preview incomplete: ${preview}`);
  else ok("import preview shows counts and duplicates");

  await page.click("#dados-merge");
  await page.waitForTimeout(400);
  const restored = await snapshot(page);
  if (!restored.sessions.includes("sess-1")) fail("session lost after reimport");
  if (!restored.notes.some((n) => n.id === "note-1" && n.body.includes("2x"))) fail("note lost after reimport");
  if (!restored.documents.some((d) => d.id === "doc-1" && d.body.includes("Exercício 1"))) fail("document lost after reimport");
  if (!restored.scheduled.includes("sch-1")) fail("scheduled block lost after reimport");
  else ok("export then reimport loses nothing");

  await openDados(page);
  await page.click("#dados-tab-import");
  await page.setInputFiles("#dados-file", {
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from("{nope"),
  });
  await page.waitForTimeout(200);
  const err = await page.locator("#dados-error").textContent();
  if (!err || /unexpected token|syntaxerror/i.test(err)) fail(`error not human: ${err}`);
  else ok("import errors are human");

  await page.click("#dados-tab-import");
  await page.setInputFiles("#dados-file", backupPath);
  await page.waitForSelector("#dados-preview:not([hidden])");
  const backupDownload = page.waitForEvent("download");
  await page.click("#dados-replace");
  await page.waitForSelector("#ui-dialog-host:not([hidden])");
  await page.click("#ui-dialog-ok");
  const autoBackup = await backupDownload;
  if (!autoBackup.suggestedFilename().includes("sos-backup")) fail("replace did not download automatic backup");
  else ok("replace downloads automatic backup after confirmation");
  await page.waitForTimeout(400);

  if (pageErrors.length) fail(`page errors: ${pageErrors.join(" | ")}`);
  else ok("no page errors");
  await context.close();

  for (const theme of ["light", "dark"]) {
    for (const vp of [
      { name: "desktop", width: 1280, height: 820 },
      { name: "375", width: 375, height: 812 },
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        locale: "pt-BR",
        isMobile: vp.name === "375",
        hasTouch: vp.name === "375",
      });
      const p = await ctx.newPage();
      await prep(p, { theme });
      await p.evaluate(() => {
        document.getElementById("history-panel").hidden = false;
        document.getElementById("panel-overlay").hidden = false;
      });
      await shot(p, `qa-79-after-history-${theme}-${vp.name}.png`);
      await openDados(p);
      await shot(p, `qa-79-after-export-${theme}-${vp.name}.png`);
      await p.click("#dados-tab-import");
      await p.waitForTimeout(120);
      await shot(p, `qa-79-after-import-${theme}-${vp.name}.png`);
      const overflow = await p.evaluate(() => {
        const card = document.querySelector(".dados-card");
        const body = document.querySelector("#dados-export-pane");
        return {
          cardScroll: card ? card.scrollHeight - card.clientHeight : 0,
          bodyOverflowX: body ? body.scrollWidth - body.clientWidth : 0,
        };
      });
      if (overflow.bodyOverflowX > 2) fail(`horizontal overflow ${theme} ${vp.name}`);
      await p.keyboard.press("Escape");
      await ctx.close();
    }
  }
  ok("after screenshots captured");
} finally {
  await browser.close();
  server.close();
}

if (failed) {
  console.error(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log("\ndados-panel tests passed");
