import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";

const BASE = process.env.POMODORO_URL || "http://127.0.0.1:8780/pomodoro/";
const OUT = process.env.ARTIFACT_DIR || "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "pt-BR" });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (err) => errors.push(String(err)));

await page.addInitScript(() => {
  document.cookie = "pomodoro_visited=1; path=/";
  localStorage.setItem("pomodoro.theme.v1", "light");
});
await page.goto(BASE, { waitUntil: "networkidle" });
await page.waitForTimeout(400);

await page.locator("#edital-open").click();
await page.locator("#edital-panel").waitFor({ state: "visible" });
await page.locator("#edital-new-plan").click();
await page.locator("#ui-dialog-input").fill("Ciclo TRF");
await page.locator("#ui-dialog-ok").click();
await page.locator("#edital-plan-list .edital-plan").waitFor();

await page.locator("#edital-import-open").click();
await page.locator("#edital-import-text").fill(`DIREITO CONSTITUCIONAL
1. Controle de constitucionalidade
MATÉRIA: Matemática
1. Funções`);
await page.locator("#edital-import-parse").click();
await page.locator("#edital-preview input").first().waitFor();
await page.locator("#edital-preview input").first().fill("Direito Constitucional");
await page.locator("#edital-import-save").click();
await page.locator("#edital-tree .edital-topic").first().waitFor();

await page.locator("#edital-cycle-open").click();
await page.locator("#ciclo-suggest").click();
const rows = page.locator("[data-cycle-subject]");
assert.equal(await rows.count(), 2);
await rows.nth(0).locator('[data-cycle-field="hours"]').fill("1");
await rows.nth(1).locator('[data-cycle-field="hours"]').fill("0.5");
await page.locator("#ciclo-save").click();
await page.waitForTimeout(300);
await page.locator("#ciclo-schedule").click();
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/qa82-ciclo-1280-light.png` });

const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
assert.ok(overflow <= 1, `page scroll ${overflow}`);

await page.locator("#edital-close").click();
await page.locator("#foco-idle-cycle").waitFor({ state: "visible" });
const now = await page.locator(".foco-idle-cycle-now").innerText();
assert.match(now, /Agora:/);
assert.match(now, /min/);
await page.screenshot({ path: `${OUT}/qa82-ciclo-idle-1280-light.png` });

await page.locator("#ciclo-skip").click();
await page.waitForTimeout(200);
const afterSkip = await page.locator(".foco-idle-cycle-now").innerText();
assert.notEqual(afterSkip, now);

await page.locator("#ciclo-start").click();
await page.waitForTimeout(400);
const running = await page.evaluate(() => document.body.innerText.includes("Pausar") || Boolean(document.querySelector("#btn-toggle")));
assert.ok(running);

await page.setViewportSize({ width: 375, height: 812 });
await page.waitForTimeout(200);
const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
assert.equal(mobileOverflow, 0);
await page.screenshot({ path: `${OUT}/qa82-ciclo-375-light.png` });

assert.equal(errors.length, 0, errors.join("\n"));
await browser.close();
console.log("ciclo-ui.test.mjs: ok");
