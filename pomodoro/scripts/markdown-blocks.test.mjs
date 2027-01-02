import assert from "node:assert/strict";
import { renderMarkdown } from "../markdown.js";

{
  const html = renderMarkdown("```js\nconst n = 1;\n```");
  assert.match(html, /<pre class="code-block"/);
  assert.match(html, /const n = 1;/);
}

{
  const html = renderMarkdown("> Uma citação");
  assert.match(html, /<blockquote>/);
  assert.match(html, /Uma citação/);
}

{
  const html = renderMarkdown("| A | B |\n| --- | --- |\n| 1 | 2 |");
  assert.match(html, /<table>/);
  assert.match(html, /<th>A<\/th>/);
  assert.match(html, /<td>2<\/td>/);
}

{
  const html = renderMarkdown("- [ ] aberto\n- [x] feito");
  assert.match(html, /task-list/);
  assert.match(html, /is-checked/);
  assert.match(html, /aberto/);
}

console.log("markdown-blocks ok");
