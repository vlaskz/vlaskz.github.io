/**
 * Assert header nav (desktop) / tabbar (mobile) stays visible & clickable
 * in every primary view across the overflow-inventory viewports.
 * Exit 0 on pass; non-zero on failure.
 */
import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const OUT = process.env.ARTIFACT_DIR || "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1024x768", width: 1024, height: 768 },
  { name: "768x1024", width: 768, height: 1024, mobile: true },
  { name: "390x844", width: 390, height: 844, mobile: true },
  { name: "375x667", width: 375, height: 667, mobile: true },
];

const VIEWS = ["foco", "agenda", "notas"];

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
const BASE = process.env.POMODORO_URL || `http://127.0.0.1:${port}/pomodoro/`;

function fail(msg) {
  console.error("FAIL:", msg);
  failures.push(msg);
}
const failures = [];

async function prep(page) {
  await page.goto(BASE, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("pomodoro.visited.v1", "1");
  });
  await page.goto(BASE + "#app", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#app-shell:not([hidden])");
  await page.evaluate(() => {
    document.getElementById("panel-overlay")?.setAttribute("hidden", "");
    window.__pomodoroTest?.closeAgenda?.();
    window.__pomodoroTest?.closeNotes?.();
  });
}

async function openView(page, view, mobile) {
  if (view === "foco") {
    if (mobile) await page.click("#tabbar-foco", { force: true });
    else await page.click("#nav-foco", { force: true });
    await page.evaluate(() => {
      window.__pomodoroTest?.closeAgenda?.();
      window.__pomodoroTest?.closeNotes?.();
    });
  } else if (view === "agenda") {
    if (mobile) await page.click("#tabbar-agenda", { force: true });
    else await page.click("#agenda-open", { force: true });
  } else if (view === "notas") {
    if (mobile) await page.click("#tabbar-notas", { force: true });
    else await page.click("#notes-open", { force: true });
  }
  await page.waitForTimeout(250);
}

async function assertNav(page, vp, view) {
  const mobile = Boolean(vp.mobile) || vp.width <= 900;
  const info = await page.evaluate((args) => {
    const mobile = Boolean(args.mobile);
    const currentView = String(args.currentView || "");
    const visible = (el) => {
      if (!el || el.hidden) return false;
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 8 && r.height > 8 && r.bottom > 0 && r.top < innerHeight;
    };
    const topbar = document.getElementById("topbar");
    const primary = document.getElementById("primary-nav");
    const tabbar = document.getElementById("mobile-tabbar");
    const agenda = document.getElementById("agenda-panel");
    const overlay = document.getElementById("panel-overlay");
    const navFoco = document.getElementById("nav-foco");
    const tabFoco = document.getElementById("tabbar-foco");
    const target = mobile ? tabFoco : navFoco;
    const r = target?.getBoundingClientRect();
    const mid = r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    const hit = mid ? document.elementFromPoint(mid.x, mid.y) : null;
    const clickable = Boolean(
      hit && target && (hit === target || target.contains(hit) || hit.closest?.("#primary-nav, #mobile-tabbar"))
    );
    const expectedDesktop = currentView === "materias" ? "foco" : currentView;
    const activeDesktop = document.querySelector(".nav-seg.is-active")?.getAttribute("data-nav") || null;
    const activeMobile = document.querySelector(".mobile-tabbar .tabbar-btn.is-active")?.id || null;
    const mobileMap = {
      foco: "tabbar-foco",
      agenda: "tabbar-agenda",
      materias: "tabbar-materias",
      notas: "tabbar-notas",
      documentos: "tabbar-docs",
    };
    return {
      topbar: visible(topbar),
      primary: visible(primary),
      tabbar: visible(tabbar),
      agendaCoversTop: Boolean(
        agenda &&
          !agenda.hidden &&
          agenda.getBoundingClientRect().top <= 8 &&
          agenda.getBoundingClientRect().height > innerHeight * 0.9
      ),
      overlayOn: overlay && !overlay.hidden && getComputedStyle(overlay).display !== "none",
      clickable,
      hit: hit?.id || hit?.className || null,
      activeDesktop,
      expectedDesktop,
      activeMobile,
      expectedMobileId: mobileMap[currentView] || null,
    };
  }, { mobile, currentView: view });

  if (!info.topbar) fail(`${vp.name}/${view}: topbar not visible`);
  if (mobile) {
    if (!info.tabbar) fail(`${vp.name}/${view}: mobile tabbar not visible`);
    if (info.activeMobile !== info.expectedMobileId) {
      fail(`${vp.name}/${view}: mobile active=${info.activeMobile} expected=${info.expectedMobileId}`);
    }
  } else if (!info.primary) {
    fail(`${vp.name}/${view}: primary-nav not visible`);
  } else if (info.activeDesktop !== info.expectedDesktop) {
    fail(`${vp.name}/${view}: desktop active=${info.activeDesktop} expected=${info.expectedDesktop}`);
  }
  if (info.agendaCoversTop) fail(`${vp.name}/${view}: agenda covers full viewport including header`);
  if (view === "agenda" && info.overlayOn) fail(`${vp.name}/${view}: overlay should not cover agenda primary view`);
  if (!info.clickable) fail(`${vp.name}/${view}: nav control not clickable (hit=${info.hit})`);
  return info;
}

const browser = await chromium.launch({ headless: true });

for (const vp of VIEWPORTS) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
  await prep(page);
  for (const view of VIEWS) {
    await openView(page, view, Boolean(vp.mobile) || vp.width <= 900);
    const info = await assertNav(page, vp, view);
    console.log("nav ok", vp.name, view, info);
    if (view === "agenda" && (vp.name === "1280x720" || vp.name === "375x667")) {
      await page.screenshot({ path: path.join(OUT, `issue-33-agenda-${vp.name}.png`), fullPage: false });
      console.log("shot", path.join(OUT, `issue-33-agenda-${vp.name}.png`));
    }
  }
  await page.close();
}

await browser.close();
server.close();
if (failures.length) {
  console.error(`Nav visibility failed with ${failures.length} errors`);
  process.exit(1);
}
console.log("nav visibility ok");
