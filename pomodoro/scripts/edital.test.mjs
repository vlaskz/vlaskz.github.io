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
await page.locator("#ui-dialog-input").fill("TRF 1ª Região");
await page.locator("#ui-dialog-ok").click();
await page.locator("#edital-plan-list .edital-plan").waitFor();

await page.locator("#edital-import-open").click();
await page.locator("#edital-import-text").fill(`DIREITO CONSTITUCIONAL
1. Constituição
1.1 Princípios fundamentais
2. Controle de constitucionalidade
MATÉRIA: Matemática
1. Álgebra
1.1 Funções`);
await page.locator("#edital-import-parse").click();
await page.locator("#edital-preview input").first().waitFor();
const previewCount = await page.locator("#edital-preview input").count();
assert.ok(previewCount >= 6, `preview rows ${previewCount}`);
await page.locator("#edital-preview input").first().fill("Direito Constitucional");
await page.locator("#edital-import-save").click();
await page.locator("#edital-tree .edital-topic").first().waitFor();

await page.locator("#edital-tree .edital-topic", { hasText: "Funções" }).click();
await page.locator("[data-set-status='studied']").click();
await page.waitForTimeout(200);
const progress = await page.locator("#edital-progress").innerText();
assert.match(progress, /tópico/);

const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
assert.ok(overflow <= 1, `page scroll ${overflow}`);

await page.screenshot({ path: `${OUT}/qa80-edital-1280-light.png` });

await page.setViewportSize({ width: 375, height: 812 });
await page.waitForTimeout(200);
const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
assert.equal(mobileOverflow, 0);
await page.screenshot({ path: `${OUT}/qa80-edital-375-light.png` });

await page.evaluate(() => {
  localStorage.setItem("pomodoro.theme.v1", "dark");
  document.documentElement.setAttribute("data-theme", "dark");
});
await page.reload({ waitUntil: "networkidle" });
await page.locator("#tabbar-edital").click();
await page.locator("#edital-panel").waitFor({ state: "visible" });
await page.screenshot({ path: `${OUT}/qa80-edital-375-dark.png` });

assert.equal(errors.length, 0, errors.join("\n"));
await browser.close();
console.log("edital.test.mjs: ok");
