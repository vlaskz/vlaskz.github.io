/**
 * Saving a note must keep inline and block LaTeX.
 * Turndown treats empty math spans as blank and drops them, so a rendered
 * `$E=mc^2$` used to come back from getMarkdown() as plain text with the math gone.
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
try {
  await page.goto(`${BASE}#app`, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.setItem("pomodoro.visited.v1", "1");
    document.cookie = "pomodoro_visited=1; Max-Age=31536000; Path=/pomodoro; SameSite=Lax";
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.evaluate(() => document.getElementById("notes-open")?.click());
  await page.evaluate(() => document.getElementById("note-new")?.click());
  await page.waitForSelector(".rich-editor.ProseMirror", { state: "visible", timeout: 20000 });

  const source = "Energia $E=mc^2$ e o bloco:\n\n$$\\int_0^1 x\\,dx$$\n";
  await page.evaluate(async (md) => {
    const mod = await import("/pomodoro/notes-editor.js");
    mod.setMarkdown(md);
  }, source);
  await page.waitForFunction(() => document.querySelectorAll(".rich-editor .katex").length >= 2, null, {
    timeout: 15000,
  });

  const saved = await page.evaluate(async () => {
    const mod = await import("/pomodoro/notes-editor.js");
    const html = document.querySelector(".rich-editor.ProseMirror").editor.getHTML();
    return { markdown: mod.getMarkdown(), html };
  });

  assert.match(saved.html, /data-math-inline/);
  assert.match(saved.html, /data-tex="E=mc\^2"/);
  assert.match(saved.markdown, /\$E=mc\^2\$/);
  assert.match(saved.markdown, /\$\$[\s\S]*\\int_0\^1 x\\,dx[\s\S]*\$\$/);
  console.log("notes-math-serialize.test.mjs: ok");
} finally {
  await browser.close();
}
