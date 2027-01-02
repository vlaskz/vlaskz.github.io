/**
 * Pasting or inserting a closed `$...$` / `$$...$$` expression must render
 * without throwing, in notes and in the documents editor.
 */
import assert from "node:assert/strict";
import { chromium } from "playwright";

const BASE = process.env.POMODORO_URL || "http://127.0.0.1:8765/pomodoro/";

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (err) => errors.push(String(err)));

try {
  await page.goto(`${BASE}#app`, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.setItem("pomodoro.visited.v1", "1");
    document.cookie = "pomodoro_visited=1; Max-Age=31536000; Path=/pomodoro; SameSite=Lax";
  });
  await page.reload({ waitUntil: "networkidle" });
  if (await page.locator("#landing:not([hidden])").count()) {
    await page.click("#landing-start");
  }
  await page.evaluate(() => document.getElementById("notes-open")?.click());
  await page.evaluate(() => document.getElementById("note-new")?.click());
  await page.waitForSelector("#note-editor-mount .ProseMirror", { state: "visible", timeout: 20000 });
  await page.locator("#note-editor-mount .ProseMirror").click();
  await page.keyboard.insertText("Doc $x^2$");
  await page.waitForFunction(() => document.querySelectorAll("#note-editor-mount .katex").length >= 1, null, {
    timeout: 10000,
  });

  await page.evaluate(() => document.getElementById("note-new")?.click());
  await page.waitForTimeout(200);
  await page.locator("#note-editor-mount .ProseMirror").click();
  await page.keyboard.insertText("$$\\frac{a}{b}$$");
  await page.waitForFunction(() => document.querySelectorAll("#note-editor-mount .katex").length >= 1, null, {
    timeout: 10000,
  });

  await page.click("#docs-open");
  await page.waitForTimeout(300);
  await page.click("#document-new");
  await page.click("#document-mode-edit");
  await page.waitForSelector("#document-editor-mount .ProseMirror", { state: "visible", timeout: 20000 });
  await page.locator("#document-editor-mount .ProseMirror").click();
  await page.keyboard.insertText("Doc $x^2$");
  await page.waitForFunction(() => document.querySelectorAll("#document-editor-mount .katex").length >= 1, null, {
    timeout: 10000,
  });

  assert.equal(errors.length, 0, errors.join("\n"));
  console.log("latex-insert.test.mjs: ok");
} finally {
  await browser.close();
}
