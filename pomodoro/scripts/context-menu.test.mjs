#!/usr/bin/env node
/**
 * Issue #78 — Soft UI context menus: mouse, keyboard, touch, and main actions.
 */
import { createServer } from "node:http";
import { mkdir } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = process.env.ARTIFACT_DIR || "/opt/cursor/artifacts";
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

async function bootApp(page, base, { theme = "light" } = {}) {
  await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
  await page.evaluate((nextTheme) => {
    document.cookie = "pomodoro_visited=1; path=/";
    try {
      localStorage.setItem("pomodoro.theme.v1", nextTheme);
      localStorage.setItem("pomodoro.visited.v1", "1");
    } catch {}
    document.documentElement.dataset.theme = nextTheme;
    document.getElementById("landing")?.setAttribute("hidden", "");
    const app = document.getElementById("app-shell");
    if (app) app.hidden = false;
    window.__pomodoroTest?.showApp?.({ mark: true });
  }, theme);
  await page.waitForTimeout(250);
}

async function seed(page) {
  return page.evaluate(async () => {
    const api = window.__pomodoroTest;
    const now = api.nowIso();
    const noteA = {
      id: "note-ctx-a",
      title: "Nota Contexto Alpha",
      body: "Texto da nota alpha com [exemplo](https://example.com/alpha).",
      links: [{ title: "Exemplo", url: "https://example.com/alpha" }],
      pinned: false,
      timerId: null,
      sessionId: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    const noteB = {
      ...noteA,
      id: "note-ctx-b",
      title: "Nota Contexto Beta",
      body: "Segunda nota para reordenar.",
      links: [],
    };
    await api.putNote(noteA);
    await api.putNote(noteB);
    await api.putDocument({
      id: "doc-ctx-a",
      title: "Doc Contexto",
      body: "Documento com [site](https://example.com/doc) e [[Doc Contexto]].",
      timerId: null,
      pinned: false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    const start = new Date();
    start.setMinutes(0, 0, 0);
    const end = new Date(start.getTime() + 50 * 60000);
    await api.putScheduled({
      id: "sched-ctx-a",
      title: "Sessao Contexto",
      subject: "Estudo",
      timerId: null,
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      status: "planned",
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    await api.refreshCaches();
    await api.openNotes();
    api.setSideTab("notes");
    api.renderNotesList();
    return { noteA: noteA.id, noteB: noteB.id };
  });
}

async function menuOpen(page) {
  return page.locator("#ctx-menu-root:not([hidden]) [role='menu']").count();
}

async function clickAction(page, id) {
  await page.waitForSelector("#ctx-menu-root:not([hidden])", { timeout: 5000 });
  const btn = page.locator(`#ctx-menu-root:not([hidden]) [data-ctx-action="${id}"]`);
  await btn.waitFor({ state: "visible", timeout: 5000 });
  await btn.click();
  await page.waitForTimeout(150);
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: false });
  console.log("shot", file);
}

async function assertNoPageScroll(page, label) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      x: doc.scrollWidth > window.innerWidth + 2,
      y: doc.scrollHeight > window.innerHeight + 2,
    };
  });
  if (overflow.x || overflow.y) fail(`${label}: page scroll x=${overflow.x} y=${overflow.y}`);
  else ok(`${label}: no page scroll`);
}

await mkdir(OUT, { recursive: true });
const { server, base } = await startServer();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 820 },
    locale: "pt-BR",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));

  await bootApp(page, base, { theme: "light" });
  await seed(page);
  await page.waitForSelector("[data-note-id='note-ctx-a']", { timeout: 8000 });

  const card = page.locator("[data-note-id='note-ctx-a']");
  await card.locator("h3").click({ button: "right" });
  await page.waitForTimeout(120);
  if (!(await menuOpen(page))) fail("right-click should open context menu");
  else ok("opened via right-click");
  const labels = await page.locator("#ctx-menu-root [role='menuitem'] .ctx-menu-label").allTextContents();
  for (const needed of ["Abrir", "Renomear", "Duplicar", "Fixar", "Copiar link [[...]]", "Exportar Markdown", "Exportar PDF", "Modo leitura", "Excluir"]) {
    if (!labels.includes(needed)) fail(`note menu missing ${needed}: ${labels.join(" | ")}`);
  }
  const shortcuts = await page.locator("#ctx-menu-root .ctx-menu-kbd").count();
  if (!shortcuts) fail("menu should show shortcuts");
  else ok("note menu actions + shortcuts");
  await assertNoPageScroll(page, "desktop light menu");
  await shot(page, "qa-78-light-desktop.png");

  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  if (await menuOpen(page)) fail("Esc should close menu");
  else ok("Esc closes menu");

  await card.focus();
  await page.keyboard.press("Shift+F10");
  await page.waitForTimeout(120);
  if (!(await menuOpen(page))) fail("Shift+F10 should open context menu");
  else ok("opened via Shift+F10");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");

  await card.locator(".ctx-menu-trigger").click({ force: true });
  await page.waitForTimeout(120);
  if (!(await menuOpen(page))) fail("⋯ button should open context menu");
  else ok("opened via ⋯ button");
  await page.mouse.click(8, 8);
  await page.waitForTimeout(80);
  if (await menuOpen(page)) fail("outside click should close menu");
  else ok("outside click closes menu");

  await card.click({ button: "right" });
  await clickAction(page, "pin");
  const pinned = await page.evaluate(async () => {
    const rows = await window.__pomodoroTest.getAllNotes();
    return rows.find((n) => n.id === "note-ctx-a")?.pinned;
  });
  if (!pinned) fail("pin action should pin the note");
  else ok("pin");

  await card.click({ button: "right" });
  await clickAction(page, "duplicate");
  const dupCount = await page.evaluate(async () => {
    const rows = await window.__pomodoroTest.getAllNotes();
    return rows.filter((n) => String(n.title || "").includes("Nota Contexto Alpha")).length;
  });
  if (dupCount < 2) fail("duplicate should create a second note");
  else ok("duplicate");

  await page.locator("[data-note-id='note-ctx-a']").click({ button: "right" });
  await clickAction(page, "copyWiki");
  const clip = await page.evaluate(async () => navigator.clipboard.readText().catch(() => ""));
  if (!String(clip).includes("[[Nota Contexto Alpha]]")) fail(`copy wiki link failed: ${clip}`);
  else ok("copy wiki link");

  await page.locator("[data-note-id='note-ctx-a']").click({ button: "right" });
  await clickAction(page, "rename");
  await page.waitForSelector("#ui-dialog-input", { timeout: 4000 });
  await page.fill("#ui-dialog-input", "Nota Renomeada");
  await page.click("#ui-dialog-ok");
  await page.waitForTimeout(200);
  const renamed = await page.evaluate(async () => {
    const row = await window.__pomodoroTest.getNote("note-ctx-a");
    return row?.title;
  });
  if (renamed !== "Nota Renomeada") fail(`rename failed: ${renamed}`);
  else ok("rename");

  const downloadPromise = page.waitForEvent("download", { timeout: 4000 }).catch(() => null);
  await page.locator("[data-note-id='note-ctx-a']").click({ button: "right" });
  await clickAction(page, "exportMd");
  const download = await downloadPromise;
  if (!download) fail("export markdown should download a file");
  else ok("export markdown");

  await page.locator("[data-note-id='note-ctx-a']").click({ button: "right" });
  await clickAction(page, "reading");
  await page.waitForTimeout(400);
  const reading = await page.locator("#note-read-preview:not([hidden])").count();
  if (!reading) fail("reading mode should show note preview");
  else ok("reading mode");

  await page.evaluate(() => window.__pomodoroTest.hideNoteEditor());
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    window.__pomodoroTest.setSideTab("notes");
    window.__pomodoroTest.renderNotesList();
  });
  await page.waitForSelector("[data-note-id='note-ctx-b']");
  await page.locator("[data-note-id='note-ctx-b']").scrollIntoViewIfNeeded();
  await page.waitForTimeout(80);
  await page.locator("[data-note-id='note-ctx-b']").click({ button: "right" });
  await page.waitForSelector("#ctx-menu-root:not([hidden])", { timeout: 4000 });
  await clickAction(page, "moveUp");
  ok("move/reorder invoked");

  await page.locator("[data-note-id='note-ctx-b']").click({ button: "right" });
  await clickAction(page, "delete");
  await page.waitForTimeout(200);
  const gone = await page.evaluate(async () => {
    const rows = await window.__pomodoroTest.getAllNotes();
    return !rows.some((n) => n.id === "note-ctx-b");
  });
  if (!gone) fail("delete should hide the note");
  const undo = page.locator(".toast-undo button");
  if (!(await undo.count())) fail("delete should show undo toast instead of confirm()");
  else {
    await undo.click();
    await page.waitForTimeout(250);
    const restored = await page.evaluate(async () => {
      const rows = await window.__pomodoroTest.getAllNotes();
      return rows.some((n) => n.id === "note-ctx-b");
    });
    if (!restored) fail("undo should restore deleted note");
    else ok("delete + undo");
  }

  await page.evaluate(async () => {
    await window.__pomodoroTest.openNotes();
    window.__pomodoroTest.setSideTab("notes");
    const note = await window.__pomodoroTest.getNote("note-ctx-a");
    await window.__pomodoroTest.startNoteEditor(note);
  });
  await page.waitForSelector("#note-editor-mount .ProseMirror", { timeout: 15000 });
  const prose = page.locator("#note-editor-mount .ProseMirror");
  await prose.click();
  await page.keyboard.type(" texto selecionado");
  await page.keyboard.down("Shift");
  for (let i = 0; i < 8; i += 1) await page.keyboard.press("ArrowLeft");
  await page.keyboard.up("Shift");
  await prose.click({ button: "right" });
  await page.waitForTimeout(150);
  const editorLabels = await page.locator("#ctx-menu-root [role='menuitem'] .ctx-menu-label").allTextContents();
  for (const needed of ["Recortar", "Copiar", "Colar", "Colar sem formatação", "Negrito", "Itálico", "Link", "Transformar em LaTeX"]) {
    if (!editorLabels.includes(needed)) fail(`editor menu missing ${needed}: ${editorLabels.join(" | ")}`);
  }
  await clickAction(page, "bold");
  ok("editor bold");

  await prose.click({ button: "right" });
  await clickAction(page, "italic");
  await prose.click({ button: "right" });
  await clickAction(page, "copy");
  await prose.click({ button: "right" });
  await clickAction(page, "pastePlain");
  await prose.click({ button: "right" });
  await clickAction(page, "toLatex");
  ok("editor copy/paste/latex");

  await prose.click({ button: "right", modifiers: ["Shift"] });
  await page.waitForTimeout(80);
  if (await menuOpen(page)) fail("Shift+right-click should keep the native menu");
  else ok("Shift+right-click leaves native menu");

  await page.evaluate(async () => {
    await window.__pomodoroTest.openDocuments();
    window.__pomodoroTest.renderDocumentsList();
  });
  await page.waitForSelector("[data-document-id='doc-ctx-a']", { timeout: 8000 });
  await page.locator("[data-document-id='doc-ctx-a'] h3").click({ button: "right" });
  await page.waitForTimeout(120);
  if (!(await menuOpen(page))) fail("document right-click should open menu");
  else ok("document menu");
  await clickAction(page, "reading");
  await page.waitForTimeout(500);
  await page.evaluate(async () => {
    const docs = window.__pomodoroTest.getDocumentsCache();
    const doc = docs.find((d) => d.id === "doc-ctx-a");
    if (doc) await window.__pomodoroTest.startDocumentEditor(doc);
  });
  await page.waitForTimeout(500);

  const previewLink = page.locator("#document-preview-body a[href], #document-preview-body .wiki-link").first();
  if (await previewLink.count()) {
    await previewLink.waitFor({ state: "visible", timeout: 5000 });
    await previewLink.click({ button: "right" });
    await page.waitForSelector("#ctx-menu-root:not([hidden])", { timeout: 4000 });
    await page.waitForTimeout(120);
    const linkLabels = await page.locator("#ctx-menu-root [role='menuitem'] .ctx-menu-label").allTextContents();
    for (const needed of ["Abrir", "Copiar", "Editar"]) {
      if (!linkLabels.includes(needed)) fail(`link menu missing ${needed}: ${linkLabels.join(" | ")}`);
    }
    await clickAction(page, "copy");
    ok("link menu");
  } else {
    fail("document preview should render a link for the link menu");
  }

  await page.evaluate(async () => {
    await window.__pomodoroTest.openAgenda();
    await window.__pomodoroTest.renderAgenda();
  });
  await page.waitForTimeout(400);
  const block = page.locator("[data-block-id='sched-ctx-a']");
  if (await block.count()) {
    await block.click({ button: "right" });
    await page.waitForTimeout(120);
    const sessionLabels = await page.locator("#ctx-menu-root [role='menuitem'] .ctx-menu-label").allTextContents();
    for (const needed of ["Iniciar agora", "Editar", "Duplicar", "Reagendar", "Excluir"]) {
      if (!sessionLabels.includes(needed)) fail(`session menu missing ${needed}: ${sessionLabels.join(" | ")}`);
    }
    await clickAction(page, "duplicate");
    const schedCount = await page.evaluate(async () => {
      const rows = await window.__pomodoroTest.getAllScheduled();
      return rows.filter((s) => String(s.title || "").includes("Sessao Contexto")).length;
    });
    if (schedCount < 2) fail("duplicate session failed");
    else ok("agenda session duplicate");

    await page.locator("[data-block-id='sched-ctx-a']").click({ button: "right" });
    await clickAction(page, "edit");
    const modal = await page.locator("#schedule-modal:not([hidden]), #schedule-form").count();
    if (!modal) fail("edit session should open schedule modal");
    else ok("agenda session edit");
    await page.evaluate(() => window.__pomodoroTest.closeScheduleModal());

    await page.locator("[data-block-id='sched-ctx-a']").click({ button: "right" });
    await clickAction(page, "reschedule");
    await page.evaluate(() => window.__pomodoroTest.closeScheduleModal());
    ok("agenda reschedule");
  } else {
    fail("seeded scheduled session should appear on agenda");
  }

  const emptyCol = page.locator(".agenda-day-col").first();
  if (await emptyCol.count()) {
    const box = await emptyCol.boundingBox();
    if (box) {
      await page.mouse.click(box.x + box.width / 2, box.y + 12, { button: "right" });
      await page.waitForTimeout(120);
      const slotLabels = await page.locator("#ctx-menu-root [role='menuitem'] .ctx-menu-label").allTextContents();
      if (!slotLabels.includes("Criar sessão aqui")) fail(`empty slot menu missing create: ${slotLabels.join(" | ")}`);
      else {
        await clickAction(page, "createHere");
        ok("empty slot create session");
        await page.evaluate(() => window.__pomodoroTest.closeScheduleModal());
      }
    }
  }

  await page.evaluate(async () => {
    await window.__pomodoroTest.openNotes();
    window.__pomodoroTest.setSideTab("notes");
    window.__pomodoroTest.renderNotesList();
  });
  await page.waitForSelector("[data-note-id='note-ctx-a']");
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
    try { localStorage.setItem("pomodoro.theme.v1", "dark"); } catch {}
  });
  await page.locator("[data-note-id='note-ctx-a']").click({ button: "right" });
  await page.waitForTimeout(120);
  await shot(page, "qa-78-dark-desktop.png");
  await page.keyboard.press("Escape");

  const mobile = await browser.newContext({
    viewport: { width: 375, height: 812 },
    locale: "pt-BR",
    hasTouch: true,
    isMobile: true,
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const mpage = await mobile.newPage();
  await bootApp(mpage, base, { theme: "light" });
  await seed(mpage);
  await mpage.evaluate(async () => {
    await window.__pomodoroTest.openNotes();
    window.__pomodoroTest.setSideTab("notes");
    window.__pomodoroTest.renderNotesList();
  });
  await mpage.waitForSelector("[data-note-id='note-ctx-a']", { timeout: 8000 });
  const mcard = mpage.locator("[data-note-id='note-ctx-a']");
  const box = await mcard.boundingBox();
  if (!box) fail("mobile note card missing box");
  else {
    await mpage.evaluate(({ x, y }) => {
      const el = document.querySelector("[data-note-id='note-ctx-a']");
      el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch", clientX: x, clientY: y }));
    }, { x: box.x + 20, y: box.y + 20 });
    await mpage.waitForTimeout(650);
    await mpage.evaluate(() => {
      const el = document.querySelector("[data-note-id='note-ctx-a']");
      el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerType: "touch" }));
    });
    if (!(await menuOpen(mpage))) fail("long-press should open context menu on mobile");
    else ok("opened via long-press");
    await assertNoPageScroll(mpage, "mobile 375 menu");
    await shot(mpage, "qa-78-light-375.png");
    await mpage.keyboard.press("Escape");
    await mpage.evaluate(() => {
      document.documentElement.dataset.theme = "dark";
    });
    await mcard.locator(".ctx-menu-trigger").click({ force: true });
    await mpage.waitForTimeout(120);
    await shot(mpage, "qa-78-dark-375.png");
  }

  if (pageErrors.length) fail(`page errors: ${pageErrors.slice(0, 5).join(" | ")}`);
  await mobile.close();
  await context.close();
} finally {
  await browser.close();
  server.close();
}

if (failed) {
  console.error(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log("\ncontext-menu tests passed");
