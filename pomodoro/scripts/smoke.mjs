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

// Fresh visitor -> landing (drop stale SW caches so asset bumps are visible)
await context.clearCookies();
await page.goto(BASE, { waitUntil: "networkidle" });
await page.evaluate(async () => {
  localStorage.clear();
  sessionStorage.clear();
  if ("serviceWorker" in navigator) {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
  }
  if (window.caches?.keys) {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  }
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
await page.evaluate(() => window.__pomodoroTest?.setSideTab?.("notes"));
await page.waitForTimeout(100);
if (await page.locator("#notes-pane:not([hidden])").count() !== 1) fail("notes tab should show notes pane");
await shot(page, "app-notes-open.png");

// Confirm default timer exists from Foco rail after leaving notes briefly
await page.evaluate(() => window.__pomodoroTest?.closeNotes?.());
await page.waitForTimeout(200);
await page.click("#nav-foco", { force: true });
await page.waitForTimeout(200);
const timerText = await page.locator("#subjects-list, #timers-pane, #subjects-rail").first().innerText();
if (!/Geral/i.test(timerText)) fail("default Geral timer missing");
await page.click("#notes-open");
await page.waitForTimeout(300);
await page.evaluate(() => window.__pomodoroTest?.setSideTab?.("notes"));

await page.click("#note-new");
await page.waitForTimeout(1200);
const editorLayout = await page.evaluate(() => {
  const chrome = document.querySelector("#note-editor .editor-chrome");
  const toolbar = document.querySelector("#note-toolbar");
  const bold = document.querySelector("#note-toolbar button[data-command='bold']");
  const r = (el) => (el ? el.getBoundingClientRect() : null);
  const chromeBox = r(chrome);
  const toolbarBox = r(toolbar);
  const boldBox = r(bold);
  return {
    chromeH: chromeBox?.height || 0,
    toolbarH: toolbarBox?.height || 0,
    boldVisible: Boolean(bold && boldBox && boldBox.height > 8 && boldBox.width > 8),
  };
});
if (editorLayout.chromeH < 120) fail(`note editor chrome collapsed (${editorLayout.chromeH}px)`);
if (!editorLayout.boldVisible) fail("toolbar bold control not usable");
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

// Return to Foco so the study stage is visible again (Notas is a full-page view).
await page.evaluate(() => window.__pomodoroTest?.closeNotes?.());
await page.click("#nav-foco", { force: true });
await page.waitForTimeout(300);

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

// Soft UI corner audit: top-left of raised cards must not flash a white triangle.
{
  await page.evaluate(() => {
    const rail = document.getElementById("subjects-rail");
    if (rail) rail.hidden = false;
    document.getElementById("app-layout")?.classList.add("rail-open");
    const idle = document.getElementById("stage-idle");
    if (idle) idle.hidden = false;
    const av = document.getElementById("stage-avulso");
    if (av) av.hidden = false;
  });
  await page.waitForTimeout(200);

  const cornerIssues = await page.evaluate(() => {
    const sels = ["#stage-avulso", "#subjects-rail", "#stage-running", ".topbar", ".neu-card", ".neu-surface"];
    const issues = [];
    const seen = new Set();
    for (const sel of sels) {
      for (const node of document.querySelectorAll(sel)) {
        if (!node || node.hidden || seen.has(node)) continue;
        seen.add(node);
        const style = getComputedStyle(node);
        const shadow = style.boxShadow || "";
        const isRaised =
          node.classList.contains("neu-card") ||
          node.classList.contains("neu-surface") ||
          node.id === "subjects-rail" ||
          node.id === "stage-running";
        if (!isRaised) continue;
        // Negative-offset light outset is the classic white-triangle vector when clipped.
        const hasLightOutset = shadow
          .split(",")
          .some((part) => !part.includes("inset") && /-\d+px\s+-\d+px/.test(part));
        if (hasLightOutset) {
          issues.push(`${sel}#${node.id || ""} uses clipped-prone light outset shadow`);
        }
        if (
          (style.overflow === "hidden" || style.overflowX === "hidden" || style.overflowY === "hidden") &&
          shadow.split(",").some((part) => !part.includes("inset") && /\d+px/.test(part))
        ) {
          issues.push(`${sel}#${node.id || node.className} clips own outset shadow`);
        }
        const radius = parseFloat(style.borderTopLeftRadius) || 0;
        if (radius < 8) issues.push(`${sel} missing Soft UI radius`);
        for (const pseudo of ["::before", "::after"]) {
          const ps = getComputedStyle(node, pseudo);
          if (ps && ps.content && ps.content !== "none" && ps.content !== '""' && ps.content !== "normal") {
            const pr = parseFloat(ps.borderTopLeftRadius) || 0;
            if (pr + 0.5 < radius && (ps.boxShadow.includes("rgb") || ps.backgroundColor !== "rgba(0, 0, 0, 0)")) {
              issues.push(`${sel}${pseudo} highlight lacks matching radius`);
            }
          }
        }
      }
    }
    return issues;
  });
  if (cornerIssues.length) fail(`soft-ui corner: ${cornerIssues.join("; ")}`);
  else console.log("soft-ui corner css ok");

  // Pixel sample: compare page bg just outside the radius vs the corner pocket.
  async function assertNoWhiteTriangle(sel, label) {
    const el = page.locator(sel).first();
    if (!(await el.count())) return;
    const box = await el.boundingBox();
    if (!box) return;
    const clip = {
      x: Math.max(0, box.x - 6),
      y: Math.max(0, box.y - 6),
      width: 56,
      height: 56,
    };
    const buf = await page.screenshot({ clip, type: "png" });
    const verdict = await page.evaluate(async (b64) => {
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = "data:image/png;base64," + b64;
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const lum = (x, y) => {
        const p = ctx.getImageData(Math.max(0, Math.min(img.width - 1, x)), Math.max(0, Math.min(img.height - 1, y)), 1, 1).data;
        return (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255;
      };
      // Crop origin is ~6 CSS px outside card; dpr scales. Card corner ≈ 12 device px in.
      const dpr = Math.max(1, Math.round(img.width / 56));
      const origin = 6 * dpr;
      const bg = lum(2 * dpr, 2 * dpr);
      // Pocket just outside the rounded curve (inside square bbox, outside arc)
      const pocket = lum(origin + Math.round(2 * dpr), origin + Math.round(2 * dpr));
      // Deep interior of card surface
      const interior = lum(origin + Math.round(28 * dpr), origin + Math.round(28 * dpr));
      // Pure/near-white flash in the corner pocket vs page background
      const flash = pocket > bg + 0.07 && pocket > 0.9 && pocket > interior + 0.03;
      return { bg, pocket, interior, flash, dpr, w: img.width };
    }, buf.toString("base64"));
    console.log("corner pixel", label, verdict);
    if (verdict.flash) fail(`soft-ui corner: white triangle pixel on ${label}`);
  }

  await assertNoWhiteTriangle("#stage-avulso", "avulso");
  await assertNoWhiteTriangle("#subjects-rail", "materias");
}

// Session plan presets + effective duration
{
  const plan = await page.evaluate(async () => {
    const api = window.__pomodoroTest;
    if (!api?.applySessionPlan || !api?.SESSION_PRESETS) return { skip: true };
    const simulado = api.SESSION_PRESETS.find((p) => p.noBreak);
    api.applySessionPlan(simulado, { reset: true });
    const after = api.getSessionPlan();
    const custom = api.normalizeSessionPlan({ focus: 40, shortBreak: 8, noBreak: false, custom: true });
    api.applySessionPlan(custom, { reset: true, remember: true });
    return {
      skip: false,
      simuladoFocus: after.focus,
      simuladoNoBreak: after.noBreak,
      customFocus: api.getSessionPlan().focus,
      presets: api.SESSION_PRESETS.length,
      summary: document.getElementById("session-plan-summary")?.textContent || "",
      chips: document.querySelectorAll("[data-session-preset]").length,
    };
  });
  if (!plan.skip) {
    if (plan.presets < 4) fail("session plan presets missing");
    if (plan.simuladoFocus !== 60 || !plan.simuladoNoBreak) fail("simulado plan not applied");
    if (plan.customFocus !== 40) fail("custom plan not applied");
    if (plan.chips < 4) fail("session plan chips not rendered");
    console.log("session plan ok", plan.summary);
  }
}

// Done blocks appear in agenda after a synthetic completed focus session
{
  const agendaDone = await page.evaluate(async () => {
    const api = window.__pomodoroTest;
    if (!api?.putSession || !api?.renderAgenda) return { skip: true };
    const id = api.createId();
    const start = new Date();
    start.setHours(10, 0, 0, 0);
    const end = new Date(start.getTime() + 25 * 60000);
    await api.putSession({
      id,
      type: "foco",
      start: start.toISOString(),
      end: end.toISOString(),
      plannedDurationMs: 25 * 60000,
      actualDurationMs: 25 * 60000,
      status: "concluida",
      label: "Smoke done block",
      timerId: api.getActiveTimerId?.() || null,
      subject: "Cálculo",
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    });
    await api.refreshCaches();
    await api.openAgenda();
    await api.renderAgenda();
    const done = document.querySelectorAll(".agenda-block-done").length;
    return { skip: false, done, id };
  });
  if (!agendaDone.skip) {
    if (agendaDone.done < 1) fail("agenda done block not rendered");
    console.log("agenda done blocks ok", agendaDone.done);
  }
}

// Phase B: notes filter groups + latex + PDF controls
{
  const notesPhase = await page.evaluate(async () => {
    const api = window.__pomodoroTest;
    if (!api?.groupNotesByTimer || !api?.filterNotes) return { skip: true };
    const timers = api.getTimersCache?.() || [];
    const grouped = api.groupNotesByTimer(
      [
        { id: "a", title: "A", body: "x", timerId: timers[0]?.id || null, pinned: true, updatedAt: "2026-01-01", links: [] },
        { id: "b", title: "B", body: "$E=mc^2$", timerId: null, pinned: false, updatedAt: "2026-01-02", links: [] },
      ],
      timers
    );
    await api.setLatex?.(true);
    await api.ensureKatexReady?.();
    const html = api.renderNoteMarkdown?.("Energia $E=mc^2$") || "";
    return {
      skip: false,
      groups: grouped.length,
      filter: document.getElementById("notes-timer-filter") ? 1 : 0,
      pdfToolbar: document.getElementById("notes-export-pdf") ? 1 : 0,
      pdfHistory: document.getElementById("export-notes-pdf") ? 1 : 0,
      latex: /katex|E\s*=\s*mc|mc\^2/i.test(html) || html.includes("E"),
      latexSetting: Boolean(api.getSettings?.().latex),
    };
  });
  if (!notesPhase.skip) {
    if (!notesPhase.filter) fail("notes timer filter missing");
    if (!notesPhase.pdfToolbar || !notesPhase.pdfHistory) fail("notes PDF export controls missing");
    if (notesPhase.groups < 1) fail("notes grouping failed");
    if (!notesPhase.latexSetting) fail("latex setting not enabled");
    console.log("phase B notes ok", notesPhase);
  }
  const pdfOpen = await page.evaluate(() => {
    const api = window.__pomodoroTest;
    if (!api?.openPrintHtml) return { skip: true };
    const win = api.openPrintHtml("<!doctype html><title>pdf-smoke</title><p>ok</p>");
    const ok = Boolean(win && !win.closed);
    try {
      win?.close?.();
    } catch {
      /* ignore */
    }
    return { skip: false, ok };
  });
  if (!pdfOpen.skip && !pdfOpen.ok) fail("openPrintHtml returned null (false popup-blocked)");
  else if (!pdfOpen.skip) console.log("phase B pdf open ok");
  await page.evaluate(async () => {
    const api = window.__pomodoroTest;
    await api?.closeAgenda?.();
  });
  await page.waitForTimeout(200);
  if (await page.locator("#notes-panel[hidden]").count()) {
    await page.click("#notes-open");
    await page.waitForTimeout(300);
  }
  await page.evaluate(() => {
    document.getElementById("tab-notes")?.click();
  });
  await page.waitForTimeout(200);
  if ((await page.locator("#notes-timer-filter").count()) !== 1) fail("notes filter not in DOM");
  await shot(page, "phase-b-notes-grouped.png");
}

// Phase C: documents tab + wikilinks
{
  const docsPhase = await page.evaluate(async () => {
    const api = window.__pomodoroTest;
    if (!api?.putDocument || !api?.setSideTab) return { skip: true };
    await api.putDocument({
      id: api.createId(),
      title: "Soma de Riemann",
      body: "# Definição\n\nIntegral de A a B.\n\n^riem1\n",
      timerId: api.getActiveTimerId?.() || null,
      annotations: [{ id: "riem1", quote: "Integral de A a B.", body: "", createdAt: api.nowIso(), updatedAt: api.nowIso() }],
      links: [],
      createdAt: api.nowIso(),
      updatedAt: api.nowIso(),
      deletedAt: null,
    });
    await api.refreshCaches();
    api.setSideTab("documents");
    api.renderDocumentsList?.();
    const tab = document.getElementById("tab-documents");
    const pane = document.getElementById("documents-pane");
    const listText = document.getElementById("documents-list")?.innerText || "";
    return {
      skip: false,
      tab: Boolean(tab),
      paneVisible: pane && !pane.hidden,
      listed: /Soma de Riemann/i.test(listText),
      count: (api.getDocumentsCache?.() || []).length,
    };
  });
  if (!docsPhase.skip) {
    if (!docsPhase.tab) fail("documents tab missing");
    if (!docsPhase.paneVisible) fail("documents pane not visible");
    if (!docsPhase.listed) fail("document not listed");
    console.log("phase C documents ok", docsPhase);
  }
  await shot(page, "phase-c-documents.png");
}

// Issue #27: SVG tabbar + icon-only controls + appearance accents
{
  const visual = await page.evaluate(() => {
    const svgIcon = document.querySelector("#tabbar-foco .tabbar-ico use");
    const appearanceBtn = document.querySelector('[data-settings-section="appearance"]');
    const iconControls = ["btn-pause", "btn-reset", "btn-skip", "stage-writing-focus", "stage-note-open-panel", "stage-note-edit", "note-new", "notes-export-pdf"];
    const icons = Object.fromEntries(
      iconControls.map((id) => {
        const el = document.getElementById(id);
        return [id, Boolean(el?.querySelector("svg use")) && Boolean(el.getAttribute("aria-label") || el.getAttribute("title"))];
      })
    );
    const glyphs = Array.from(document.querySelectorAll("button")).filter((b) => /^[‹›▶▦◈✎]$/.test((b.textContent || "").trim()));
    return {
      tabSvg: Boolean(svgIcon),
      appearance: Boolean(appearanceBtn),
      icons,
      glyphButtons: glyphs.map((b) => b.id || b.textContent),
    };
  });
  if (!visual.tabSvg) fail("tabbar SVG icons missing");
  if (!visual.appearance) fail("appearance settings missing");
  for (const [id, ok] of Object.entries(visual.icons || {})) {
    if (!ok) fail(`icon control missing svg/tooltip: ${id}`);
  }
  if (visual.glyphButtons?.length) fail(`glyph text buttons remain: ${visual.glyphButtons.join(",")}`);
  await page.click("#settings-open");
  await page.waitForTimeout(200);
  await page.locator('[data-settings-section="appearance"]').click({ force: true });
  await page.waitForTimeout(200);
  if ((await page.locator("#theme-presets .theme-preset-chip").count()) < 3) fail("theme presets missing");
  await shot(page, "issue-27-appearance.png");
  await page.click("#settings-close");
  console.log("issue 27 visual ok", visual);
}

// Issue #22 export formats controls
{
  const exp = await page.evaluate(() => ({
    xlsx: Boolean(document.getElementById("export-xlsx")),
    odt: Boolean(document.getElementById("export-odt")),
    agenda: Boolean(document.getElementById("export-agenda-csv")),
    docsPdf: Boolean(document.getElementById("export-docs-pdf")),
  }));
  if (!exp.xlsx || !exp.odt || !exp.agenda || !exp.docsPdf) fail("export format buttons missing");
  console.log("issue 22 export controls ok", exp);
}

// Issue #24 i18n — parity, en switch, and pt-BR chrome without EN mix
{
  const i18n = await page.evaluate(async () => {
    const api = window.__pomodoroTest;
    if (!api?.assertLocaleParity || !api?.applyLocale) return { skip: true };
    const missing = api.assertLocaleParity();
    const gaps = Object.values(missing).flat();
    api.applyLocale("en");
    const enNav = document.querySelector("#tabbar-foco span[data-i18n], #tabbar-foco [data-i18n]")?.textContent
      || document.querySelector("#tabbar-foco")?.innerText;
    const enPause = document.getElementById("btn-pause")?.getAttribute("aria-label")
      || document.getElementById("btn-pause")?.textContent
      || "";
    const enSession = document.getElementById("session-meta")?.textContent || "";
    api.applyLocale("pt-BR");
    api.render?.(true);
    const labelOf = (id) => {
      const el = document.getElementById(id);
      return (el?.getAttribute("aria-label") || el?.getAttribute("title") || el?.textContent || "").trim();
    };
    const pt = {
      foco: document.querySelector("#nav-foco")?.textContent?.trim(),
      notas: document.querySelector("#notes-open")?.textContent?.trim(),
      pause: labelOf("btn-pause"),
      panel: labelOf("stage-note-open-panel"),
      writing: labelOf("stage-writing-focus"),
      reset: labelOf("btn-reset"),
      subjects: document.querySelector("#subjects-rail h2, .subjects-rail h2, [data-i18n='subjects.title']")?.textContent?.trim(),
      newNote: labelOf("note-new"),
      lang: document.documentElement.lang,
    };
    return {
      skip: false,
      gaps: gaps.length,
      localeSelect: Boolean(document.getElementById("setting-locale")),
      enNav,
      enPause,
      enSession,
      pt,
    };
  });
  if (!i18n.skip) {
    if (i18n.gaps) fail("i18n locale key gaps");
    if (!i18n.localeSelect) fail("locale control missing");
    const nativeSelects = await page.evaluate(() =>
      Array.from(document.querySelectorAll("#app-shell select, #notes-panel select, #settings-panel select, #schedule-modal select")).map((el) => el.id || el.name)
    );
    if (nativeSelects.length) fail("native select remains: " + nativeSelects.join(","));
    if (!/Focus/i.test(String(i18n.enNav || ""))) fail("en locale not applied to tabbar");
    if (!/Pause|Resume/i.test(String(i18n.enPause || ""))) fail("en pause label missing");
    const pt = i18n.pt || {};
    if (pt.lang !== "pt-BR") fail("html lang should be pt-BR");
    if (pt.foco !== "Foco") fail(`pt nav.foco got ${pt.foco}`);
    if (pt.notas && pt.notas !== "Notas") fail(`pt nav.notas got ${pt.notas}`);
    if (pt.pause && !/Pausar|Continuar/.test(pt.pause)) fail(`pt pause mixed/en: ${pt.pause}`);
    if (pt.panel && pt.panel !== "Painel") fail(`pt panel got ${pt.panel}`);
    if (pt.writing && pt.writing !== "Foco na escrita") fail(`pt writing got ${pt.writing}`);
    if (pt.reset && pt.reset !== "Reiniciar") fail(`pt reset got ${pt.reset}`);
    if (pt.subjects && pt.subjects !== "Matérias") fail(`pt subjects got ${pt.subjects}`);
    if (pt.newNote && pt.newNote !== "Nova nota") fail(`pt new note got ${pt.newNote}`);
    // English chrome must not linger under pt-BR
    const enLeak = ["Focus", "Notes", "Pause", "Panel", "Save", "New note", "Subjects", "Focus on writing"];
    for (const word of enLeak) {
      if (Object.values(pt).some((v) => v === word)) fail(`EN chrome leaked under pt-BR: ${word}`);
    }
    console.log("issue 24 i18n ok", i18n);
  }
}

// Issue #33: header/tabbar remain visible on primary views (sample 1280)
{
  await page.evaluate(() => {
    document.getElementById("panel-overlay")?.setAttribute("hidden", "");
    window.__pomodoroTest?.closeNotes?.();
  });
  await page.click("#agenda-open", { force: true });
  await page.waitForTimeout(300);
  const nav33 = await page.evaluate(() => {
    const top = document.getElementById("topbar");
    const nav = document.getElementById("primary-nav");
    const agenda = document.getElementById("agenda-panel");
    const overlay = document.getElementById("panel-overlay");
    const tr = top?.getBoundingClientRect();
    const ar = agenda?.getBoundingClientRect();
    const visible = (el) => {
      if (!el || el.hidden) return false;
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden") return false;
      const r = el.getBoundingClientRect();
      return r.width > 8 && r.height > 8;
    };
    return {
      topbar: visible(top),
      primary: visible(nav),
      agendaBelowHeader: Boolean(agenda && !agenda.hidden && ar.top >= (tr?.bottom || 0) - 2),
      overlayOff: !overlay || overlay.hidden || getComputedStyle(overlay).display === "none",
    };
  });
  if (!nav33.topbar || !nav33.primary) fail("issue 33: top nav missing on agenda");
  if (!nav33.agendaBelowHeader) fail("issue 33: agenda covers header");
  if (!nav33.overlayOff) fail("issue 33: overlay should stay off for agenda");
  console.log("issue 33 agenda nav ok", nav33);
  await page.click("#nav-foco", { force: true });
  await page.evaluate(() => window.__pomodoroTest?.closeAgenda?.());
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
