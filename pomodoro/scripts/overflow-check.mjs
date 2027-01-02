import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const label = process.argv.includes("--label") ? process.argv[process.argv.indexOf("--label") + 1] : "after";
const outPath = `/opt/cursor/artifacts/overflow-${label}.json`;

const VIEWPORTS = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1024x768", width: 1024, height: 768 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "390x844", width: 390, height: 844 },
  { name: "375x667", width: 375, height: 667 },
];

const SELECTORS = ["#main", "#subjects-rail", "#notes-panel", "#agenda-panel", "#settings-panel", "#history-panel", "#auth-sheet", "[data-agenda-scroll]", "html"];

const server = http.createServer((req, res) => {
  let rel = decodeURIComponent((req.url || "/").split("?")[0]);
  if (rel === "/") rel = "/pomodoro/index.html";
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.join(ROOT, rel.replace(/^\//, ""));
  if (!fs.existsSync(file)) {
    res.writeHead(404);
    res.end("no");
    return;
  }
  res.writeHead(200, { "Cache-Control": "no-store" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const BASE = `http://127.0.0.1:${port}/pomodoro/`;

async function prep(page) {
  await page.addInitScript(() => {
    localStorage.setItem("pomodoro.visited.v1", "1");
    localStorage.setItem("pomodoro.theme.v1", "light");
    localStorage.setItem("pomodoro.notesOpen.v1", "0");
    document.cookie = "pomodoro_visited=1; Max-Age=31536000; Path=/pomodoro; SameSite=Lax";
  });
  await page.goto(BASE + "#app", { waitUntil: "domcontentloaded", timeout: 15000 });
  if (await page.locator("#landing:not([hidden])").count()) await page.click("#landing-start");
  await page.waitForSelector("#app-shell:not([hidden])", { timeout: 10000 });
}

async function measure(page) {
  return page.evaluate((sels) =>
    sels.map((sel) => {
      const el = document.querySelector(sel);
      if (!el || el.hidden || getComputedStyle(el).display === "none") return { sel, overflow: 0, skip: true };
      return { sel, overflow: Math.max(0, el.scrollHeight - el.clientHeight), clientH: el.clientHeight, scrollH: el.scrollHeight };
    })
  , SELECTORS);
}

async function closeAll(page) {
  await page.keyboard.press("Escape").catch(() => {});
  await page.evaluate(() => {
    ["agenda-panel", "notes-panel", "settings-panel", "history-panel", "auth-modal", "subjects-rail"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.hidden = true;
    });
    document.getElementById("app-layout")?.classList.remove("notes-open", "rail-open");
    document.getElementById("panel-overlay")?.setAttribute("hidden", "");
  });
}

const scenarios = [
  { name: "main", run: async (p) => { await closeAll(p); } },
  {
    name: "agenda-week",
    run: async (p) => {
      await closeAll(p);
      await p.evaluate(() => document.getElementById("agenda-open")?.click());
      await p.waitForTimeout(400);
    },
  },
  {
    name: "notes",
    run: async (p) => {
      await closeAll(p);
      await p.evaluate(() => document.getElementById("notes-open")?.click() || document.getElementById("tabbar-notas")?.click());
      await p.waitForTimeout(350);
    },
  },
  {
    name: "settings",
    run: async (p) => {
      await closeAll(p);
      await p.click("#settings-open");
      await p.waitForTimeout(300);
    },
  },
  {
    name: "auth-modal",
    run: async (p) => {
      await closeAll(p);
      await p.evaluate(() => {
        document.getElementById("account-open").hidden = false;
        document.getElementById("account-menu-btn").hidden = true;
        document.getElementById("account-open").click();
      });
      await p.waitForTimeout(300);
    },
  },
];

const browser = await chromium.launch({ headless: true });
const report = { label, viewports: {} };
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, locale: "pt-BR" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  await prep(page);
  report.viewports[vp.name] = {};
  for (const sc of scenarios) {
    try {
      await sc.run(page);
      const rows = await measure(page);
      const overflowing = rows.filter((r) => !r.skip && r.overflow > 8);
      report.viewports[vp.name][sc.name] = { overflowing };
      console.log(`${vp.name} ${sc.name}: ${overflowing.length ? overflowing.map((r) => `${r.sel}+${r.overflow}`).join(", ") : "OK"}`);
    } catch (e) {
      report.viewports[vp.name][sc.name] = { error: e.message };
      console.log(`${vp.name} ${sc.name}: ERROR ${e.message.split("\n")[0]}`);
    }
  }
  await ctx.close();
}
fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
const md = ["# Overflow " + label, "", "| Viewport | View | Overflow |", "|---|---|---|"];
for (const vp of VIEWPORTS) {
  for (const sc of scenarios) {
    const cell = report.viewports[vp.name][sc.name];
    md.push(`| ${vp.name} | ${sc.name} | ${cell.error ? "ERROR" : cell.overflowing?.length ? cell.overflowing.map((r) => `${r.sel}+${r.overflow}`).join("; ") : "—"} |`);
  }
}
fs.writeFileSync(outPath.replace(/\.json$/, ".md"), md.join("\n") + "\n");
console.log("wrote", outPath);
await browser.close();
server.close();
