import assert from "node:assert/strict";
import { renderMarkdown, isSafeImageSrc } from "../markdown.js";
import { parseNoteImageSrc, looksLikeImageUrl } from "../note-images.js";

{
  const html = renderMarkdown("Veja ![foto](https://example.com/a.png)");
  assert.match(html, /<img /);
  assert.match(html, /data-note-image="https:\/\/example.com\/a.png"/);
  assert.match(html, /alt="foto"/);
  assert.doesNotMatch(html, /!\[foto\]/);
}

{
  const html = renderMarkdown("![local](note-image://local/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee)");
  assert.match(html, /data-note-image="note-image:\/\/local\/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"/);
  assert.doesNotMatch(html, /src="note-image:/);
}

{
  const html = renderMarkdown("https://cdn.example.com/pic.webp");
  assert.match(html, /<img /);
  assert.match(html, /pic\.webp/);
}

{
  const html = renderMarkdown("[site](https://example.com)");
  assert.match(html, /<a /);
  assert.doesNotMatch(html, /<img /);
}

{
  const html = renderMarkdown("![x](javascript:alert(1))");
  assert.doesNotMatch(html, /<img /);
}

assert.equal(isSafeImageSrc("https://example.com/a.jpg"), true);
assert.equal(isSafeImageSrc("note-image://local/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"), true);
assert.equal(isSafeImageSrc("javascript:alert(1)"), false);

const local = parseNoteImageSrc("note-image://local/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
assert.equal(local?.kind, "local");
const cloud = parseNoteImageSrc(
  "note-image://aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/ffffffff-1111-2222-3333-444444444444.webp"
);
assert.equal(cloud?.kind, "cloud");
assert.equal(looksLikeImageUrl("https://example.com/z.gif"), true);
assert.equal(looksLikeImageUrl("https://example.com/page"), false);

console.log("note-images.test.mjs: ok");
