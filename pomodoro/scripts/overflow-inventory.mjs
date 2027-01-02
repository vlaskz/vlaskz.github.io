/**
 * Measure scroll overflow for every major view/panel at common viewports.
 * Usage: node pomodoro/scripts/overflow-inventory.mjs [--out path] [--label before|after]
 */
import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const label = process.argv.includes("--label")
  ? process.argv[process.argv.indexOf("--label") + 1]
  : "measure";
const outPath =
  (process.argv.includes("--out") && process.argv[process.argv.indexOf("--out") + 1]) ||
  `/opt/cursor/artifacts/overflow-${label}.json`;

const VIEWPORTS = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1024x768", width: 1024, height: 768 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "390x844", width: 390, height: 844, mobile: true },
  { name: "375x667", width: 375, height: 667, mobile: true },
];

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

const SELECTORS = [
  { id: "main", sel: "#main" },
  { id: "app-shell", sel: "#app-shell" },
  { id: "notes-panel", sel: "#notes-panel" },
  { id: "timers-pane", sel: "#timers-pane" },
  { id: "timers-list", sel: "#timers-list" },
  { id: "notes-pane", sel: "#notes-pane" },
  { id: "notes-list", sel: "#notes-list" },
  { id: "note-editor", sel: "#note-editor" },
  { id: "agenda-panel", sel: "#agenda-panel" },
  { id: "agenda-board", sel: "#agenda-board" },
  { id: "agenda-scroll", sel: "[data-agenda-scroll]" },
  { id: "agenda-summary", sel: ".agenda-summary" },
  { id: "history-panel", sel: "#history-panel" },
  { id: "history-list", sel: "#history-list" },
  { id: "settings-panel", sel: "#settings-panel" },
  { id: "settings-form", sel: "#settings-form" },
  { id: "auth-modal", sel: "#auth-modal" },
  { id: "auth-sheet", sel: "#auth-sheet" },
  { id: "account-menu", sel: "#account-menu" },
  { id: "import-modal", sel: "#import-modal .modal-card" },
  { id: "privacy-modal", sel: "#privacy-modal .modal-card" },
  { id: "ui-dialog", sel: ".ui-dialog" },
  { id: "document", sel: "html" },
];

async function prep(page) {
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 15000 });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 });
  if (await page.locator("#landing:not([hidden])").count()) {
    await page.click("#landing-start");
  } else {
    await page.evaluate(() => {
      localStorage.setItem("pomodoro.visited.v1", "1");
      document.cookie = "pomodoro_visited=1; Max-Age=31536000; Path=/pomodoro; SameSite=Lax";
    });
    await page.goto(BASE + "#app", { waitUntil: "domcontentloaded", timeout: 15000 });
  }
  await page.waitForSelector("#app-shell:not([hidden])", { timeout: 10000 });
  await page.evaluate(() => {
    localStorage.setItem("pomodoro.theme.v1", "light");
    localStorage.setItem("pomodoro.notesOpen.v1", "0");
  });
  await page.waitForTimeout(150);
}

async function openNotesPanel(page) {
  await page.evaluate(() => {
    const tab = document.getElementById("tabbar-notas");
    if (tab && getComputedStyle(tab).display !== "none") tab.click();
    else document.getElementById("notes-open")?.click();
  });
  await page.waitForTimeout(220);
}

async function openAgendaPanel(page) {
  if (await page.locator("#tabbar-agenda").isVisible()) {
    await page.locator("#tabbar-agenda").click({ force: true });
  } else {
    await page.locator("#agenda-open").click({ force: true });
  }
  await page.waitForTimeout(250);
}

const INNER_SCROLL_OK = new Set([
  "note-editor",
  "notes-list",
  "timers-list",
  "history-list",
  "agenda-scroll",
  "settings-form",
  "auth-sheet",
]);

async function measure(page) {
  return page.evaluate((selectors) => {
    const rows = [];
    for (const { id, sel } of selectors) {
      const el = document.querySelector(sel);
      if (!el) {
        rows.push({ id, present: false, overflow: 0, viewportOverflow: 0 });
        continue;
      }
      const style = getComputedStyle(el);
      if (style.display === "none" || el.hidden) {
        rows.push({ id, present: true, hidden: true, overflow: 0, viewportOverflow: 0 });
        continue;
      }
      const clientH = el.clientHeight;
      const scrollH = el.scrollHeight;
      const overflow = Math.max(0, scrollH - clientH);
      const r = el.getBoundingClientRect();
      const viewportOverflow = Math.max(
        0,
        Math.ceil(r.bottom - window.innerHeight),
        Math.ceil(-r.top),
        Math.ceil(r.right - window.innerWidth)
      );
      rows.push({
        id,
        present: true,
        hidden: false,
        clientH,
        scrollH,
        overflow,
        overflowY: style.overflowY,
        viewportOverflow,
      });
    }
    return rows;
  }, SELECTORS);
}

async function closeAll(page) {
  await page.keyboard.press("Escape");
  await page.waitForTimeout(120);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(120);
  await page.evaluate(() => {
    document.querySelectorAll("[id$='-panel'], #auth-modal, #import-modal, #privacy-modal, #agenda-panel, #account-menu, #ui-dialog-host").forEach((el) => {
      if ("hidden" in el) el.hidden = true;
    });
    document.getElementById("panel-overlay")?.setAttribute("hidden", "");
    document.body.classList.remove("notes-drawer-open", "ui-dialog-open", "zen-mode");
    document.getElementById("app-layout")?.classList.remove("notes-open");
    document.getElementById("notes-panel")?.setAttribute("hidden", "");
  });
}

const scenarios = [
  {
    name: "main",
    run: async (page) => {
      await closeAll(page);
      await page.waitForTimeout(150);
    },
  },
  {
    name: "timers-tab",
    run: async (page) => {
      await closeAll(page);
      await openNotesPanel(page);
      await page.locator("#tab-timers").click({ force: true });
      await page.waitForTimeout(150);
    },
  },
  {
    name: "notes-list",
    run: async (page) => {
      await closeAll(page);
      await openNotesPanel(page);
      await page.locator("#tab-notes").click({ force: true });
      await page.waitForTimeout(150);
    },
  },
  {
    name: "notes-editor",
    run: async (page) => {
      await closeAll(page);
      await openNotesPanel(page);
      await page.evaluate(() => {
        document.getElementById("tab-notes")?.click();
        document.getElementById("note-new")?.click();
      });
      await page.waitForTimeout(500);
    },
  },
  {
    name: "agenda-week",
    run: async (page) => {
      await closeAll(page);
      await openAgendaPanel(page);
      await page.locator("#agenda-view-week").click({ force: true });
      await page.waitForTimeout(200);
    },
  },
  {
    name: "agenda-day",
    run: async (page) => {
      await closeAll(page);
      await openAgendaPanel(page);
      await page.locator("#agenda-view-day").click({ force: true });
      await page.waitForTimeout(200);
    },
  },
  {
    name: "agenda-month",
    run: async (page) => {
      await closeAll(page);
      await openAgendaPanel(page);
      await page.locator("#agenda-view-month").click({ force: true });
      await page.waitForTimeout(200);
    },
  },
  {
    name: "history",
    run: async (page) => {
      await closeAll(page);
      await page.evaluate(() => {
        const panel = document.getElementById("history-panel");
        const overlay = document.getElementById("panel-overlay");
        if (panel) panel.hidden = false;
        if (overlay) overlay.hidden = false;
        document.getElementById("history-open")?.click();
        if (panel) panel.hidden = false;
      });
      await page.waitForTimeout(200);
    },
  },
  {
    name: "settings",
    run: async (page) => {
      await closeAll(page);
      await page.evaluate(() => {
        document.getElementById("settings-open")?.click();
        const panel = document.getElementById("settings-panel");
        if (panel) panel.hidden = false;
        const overlay = document.getElementById("panel-overlay");
        if (overlay) overlay.hidden = false;
      });
      await page.waitForTimeout(200);
    },
  },
  {
    name: "auth-modal",
    run: async (page) => {
      await closeAll(page);
      await page.evaluate(() => {
        document.getElementById("account-open").hidden = false;
        document.getElementById("account-menu-btn").hidden = true;
      });
      await page.locator("#account-open").click({ force: true });
      await page.waitForTimeout(200);
    },
  },
  {
    name: "account-menu",
    run: async (page) => {
      await closeAll(page);
      await page.evaluate(() => {
        const open = document.getElementById("account-open");
        const chip = document.getElementById("account-menu-btn");
        open.hidden = true;
        chip.hidden = false;
        document.getElementById("account-chip-name").textContent = "Vlaskz";
      });
      await page.locator("#account-menu-btn").click({ force: true });
      await page.waitForTimeout(150);
    },
  },
  {
    name: "import-modal",
    run: async (page) => {
      await closeAll(page);
      await page.evaluate(() => {
        const history = document.getElementById("history-panel");
        const overlay = document.getElementById("panel-overlay");
        if (history) history.hidden = false;
        if (overlay) overlay.hidden = false;
        document.getElementById("import-open")?.click();
      });
      await page.waitForTimeout(250);
      if (await page.locator("#import-modal:not([hidden])").count() !== 1) {
        await page.evaluate(() => {
          const modal = document.getElementById("import-modal");
          if (modal) modal.hidden = false;
        });
        await page.waitForTimeout(100);
      }
    },
  },
  {
    name: "ui-dialog",
    run: async (page) => {
      await closeAll(page);
      await page.evaluate(() => {
        if (window.__pomodoroTest?.uiConfirm) {
          window.__pomodoroTest.uiConfirm({ title: "Teste", message: "Mensagem de diálogo de confirmação para medir overflow." });
        }
      });
      await page.waitForTimeout(200);
    },
  },
  {
    name: "zen",
    run: async (page) => {
      await closeAll(page);
      await page.evaluate(() => {
        document.getElementById("zen-toggle")?.click();
        document.body.classList.add("zen-mode");
      });
      await page.waitForTimeout(200);
    },
  },
];

const browser = await chromium.launch({ headless: true });
const report = { label, generatedAt: new Date().toISOString(), viewports: {} };

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    locale: "pt-BR",
    ...(vp.mobile ? { isMobile: true, hasTouch: true } : {}),
  });
  const page = await context.newPage();
  await prep(page);
  report.viewports[vp.name] = {};
  for (const scenario of scenarios) {
    try {
      await scenario.run(page);
      const rows = await measure(page);
      const overflowing = rows.filter((r) => {
        if (!r.present || r.hidden) return false;
        const vpOverflow = r.viewportOverflow || 0;
        const pageLevel = ["main", "app-shell", "document"].includes(r.id);
        const inner = INNER_SCROLL_OK.has(r.id);
        // Page-level: only fail when the box itself spills past the viewport.
        if (pageLevel) return vpOverflow > 8;
        // Accepted inner document scroll (notes body, etc.): ignore scrollHeight delta.
        if (inner) return vpOverflow > 8;
        if (["notes-panel", "settings-panel", "history-panel", "agenda-panel", "auth-modal", "agenda-board", "agenda-scroll", "agenda-summary"].includes(r.id)) {
          // Panels may intentionally scroll internally; fail on viewport spill or huge unconstrained growth.
          return vpOverflow > 8 || (r.overflow > 48 && r.overflowY === "visible");
        }
        return r.overflow > 8 || vpOverflow > 8;
      });
      report.viewports[vp.name][scenario.name] = {
        overflowing: overflowing.map((r) => ({
          id: r.id,
          overflow: r.overflow,
          viewportOverflow: r.viewportOverflow || 0,
          clientH: r.clientH,
          scrollH: r.scrollH,
        })),
        all: rows,
      };
      console.log(
        `${vp.name} ${scenario.name}: ${
          overflowing.length
            ? overflowing
                .map((r) =>
                  (r.viewportOverflow || 0) > 8
                    ? `${r.id}@vp+${r.viewportOverflow}`
                    : `${r.id}+${r.overflow}`
                )
                .join(", ")
            : "OK"
        }`
      );
    } catch (err) {
      report.viewports[vp.name][scenario.name] = { error: String(err) };
      console.error(`${vp.name} ${scenario.name}: ERROR`, err.message);
    }
  }
  await context.close();
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log("wrote", outPath);

// Markdown summary table
const lines = [`# Overflow inventory (${label})`, "", "| Viewport | View | Overflowing |", "|---|---|---|"];
for (const vp of VIEWPORTS) {
  for (const scenario of scenarios) {
    const cell = report.viewports[vp.name][scenario.name];
    if (cell?.error) lines.push(`| ${vp.name} | ${scenario.name} | ERROR |`);
    else if (!cell?.overflowing?.length) lines.push(`| ${vp.name} | ${scenario.name} | — |`);
    else
      lines.push(
        `| ${vp.name} | ${scenario.name} | ${cell.overflowing.map((r) => `${r.id} (+${r.overflow}px)`).join("; ")} |`
      );
  }
}
const mdPath = outPath.replace(/\.json$/, ".md");
fs.writeFileSync(mdPath, lines.join("\n") + "\n");
console.log("wrote", mdPath);

await browser.close();
server.close();
