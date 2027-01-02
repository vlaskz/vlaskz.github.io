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
await page.locator("#edital-new-plan").click();
await page.locator("#ui-dialog-input").fill("Revisões");
await page.locator("#ui-dialog-ok").click();
await page.locator("#edital-import-open").click();
await page.locator("#edital-import-text").fill("DIREITO CONSTITUCIONAL\n1. Controle de constitucionalidade");
await page.locator("#edital-import-parse").click();
await page.locator("#edital-import-save").click();
await page.locator("#edital-tree .edital-topic", { hasText: "Controle de constitucionalidade" }).waitFor();
await page.locator("#edital-close").click();

const topicId = await page.evaluate(async () => {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open("pomodoro-db");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const topics = await new Promise((resolve, reject) => {
    const tx = db.transaction("studyTopics", "readonly");
    const req = tx.objectStore("studyTopics").getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  const topic = topics.find((row) => row.title === "Controle de constitucionalidade");
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const dueDay = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
  await new Promise((resolve, reject) => {
    const tx = db.transaction("studyReviews", "readwrite");
    tx.objectStore("studyReviews").put({
      id: crypto.randomUUID(),
      topicId: topic.id,
      dueDay,
      intervalDays: 1,
      step: 0,
      ease: 2.5,
      status: "pending",
      grade: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return topic.id;
});
assert.ok(topicId);

await page.reload({ waitUntil: "networkidle" });
await page.locator("#foco-idle-reviews").waitFor({ state: "visible" });
const queue = await page.locator("#foco-idle-reviews").innerText();
assert.match(queue, /Revisões de hoje/);
assert.match(queue, /Atrasada/);
await page.screenshot({ path: `${OUT}/qa84-revisoes-1280-light.png` });

await page.locator("#agenda-open").click();
await page.locator("#agenda-reviews").waitFor({ state: "visible" });
assert.match(await page.locator("#agenda-reviews-count").innerText(), /1/);
await page.screenshot({ path: `${OUT}/qa84-revisoes-agenda-1280.png` });
await page.locator("#nav-foco").click();

await page.locator("[data-review-start]").first().click();
await page.waitForTimeout(400);
const clock = await page.locator("#clock, .clock, #timer-display").first().innerText().catch(() => "");
const body = await page.locator("body").innerText();
assert.match(body, /15:00|Pausar/);
assert.ok(clock === "" || /15:00|14:/.test(clock) || /Pausar/.test(body));

await page.evaluate(async () => {
  await window.__pomodoroTest.completePhase();
});
await page.locator("#revisao-grade").waitFor({ state: "visible" });
await page.locator("[data-review-grade='hard']").click();
await page.waitForTimeout(300);

const nextDue = await page.evaluate(async () => {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open("pomodoro-db");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const rows = await new Promise((resolve, reject) => {
    const tx = db.transaction("studyReviews", "readonly");
    const req = tx.objectStore("studyReviews").getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  return rows.filter((row) => row.status === "pending").map((row) => row.intervalDays);
});
assert.ok(nextDue.includes(1), `hard reset interval ${nextDue.join(",")}`);

const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
assert.ok(overflow <= 1, `page scroll ${overflow}`);

await page.setViewportSize({ width: 375, height: 812 });
await page.waitForTimeout(200);
await page.screenshot({ path: `${OUT}/qa84-revisoes-375-light.png` });

assert.equal(errors.length, 0, errors.join("\n"));
await browser.close();
console.log("revisoes-ui.test.mjs: ok");
