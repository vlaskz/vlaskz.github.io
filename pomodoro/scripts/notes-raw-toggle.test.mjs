/**
 * Markdown toggle must snapshot the editor before rawMode flips.
 * getMarkdown() reads the raw textarea while rawMode is true, so assigning
 * getMarkdown() after the flip copies an empty textarea and wipes the note.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const src = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "notes-editor.js"),
  "utf8"
);

const start = src.indexOf("opts.rawToggle.onclick");
assert.ok(start >= 0, "raw toggle handler missing");
const handler = src.slice(start, start + 900);

const captureAt = handler.indexOf("htmlToMarkdown(editor.getHTML())");
const flipAt = handler.indexOf("rawMode = nextRaw");
const assignAt = handler.indexOf("opts.rawArea.value = editorMarkdown");

assert.ok(captureAt >= 0, "toggle must snapshot editor HTML to markdown");
assert.ok(flipAt >= 0, "toggle must set rawMode from the captured next state");
assert.ok(assignAt >= 0, "toggle must write the snapshot into the raw textarea");
assert.ok(captureAt < flipAt, "markdown snapshot must happen before rawMode flips");
assert.ok(flipAt < assignAt, "raw textarea is filled after entering raw mode");
assert.doesNotMatch(
  handler,
  /rawMode = !rawMode;[\s\S]{0,240}opts\.rawArea\.value = getMarkdown\(\)/,
  "do not call getMarkdown() after rawMode is already true"
);

console.log("notes-raw-toggle.test.mjs: ok");
