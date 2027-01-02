import assert from "node:assert/strict";
import {
  collectWikiTargets,
  ensureBlockAnchor,
  parseWikiLinks,
  replaceWikiLinks,
} from "../obsidian-parse.js";
import { buildBacklinkIndex, listBacklinksFor, resolveWikiTarget, buildWikiCatalog } from "../wiki-resolve.js";
import { renderMarkdownWithWiki } from "../wiki-render.js";

{
  const links = parseWikiLinks("See [[Soma de Riemann|Riemann]] and ![[Nota#Intro]] and \\[[literal]] and `[[code]]`");
  assert.equal(links.length, 2);
  assert.equal(links[0].title, "Soma de Riemann");
  assert.equal(links[0].alias, "Riemann");
  assert.equal(links[1].embed, true);
  assert.equal(links[1].section, "Intro");
}

{
  const out = replaceWikiLinks("x [[A]] y", (l) => `<a>${l.title}</a>`);
  assert.equal(out, "x <a>A</a> y");
  const escaped = replaceWikiLinks("x \\[[A]] y", () => "NO");
  assert.equal(escaped, "x [[A]] y");
  const turndownEscaped = replaceWikiLinks("x \\[\\[A\\]\\] y", () => "NO");
  assert.equal(turndownEscaped, "x [[A]] y");
}

{
  const docs = [{ id: "d1", title: "Soma de Riemann", body: "def\n\n^abc\n", deletedAt: null }];
  const notes = [{ id: "n1", title: "Integral Indefinida", body: "Veja [[Soma de Riemann^abc]]", deletedAt: null }];
  const catalog = buildWikiCatalog(notes, docs);
  const target = resolveWikiTarget(catalog, "Soma de Riemann");
  assert.equal(target.id, "d1");
  const index = buildBacklinkIndex(notes, docs);
  const backs = listBacklinksFor(index, { ...docs[0], kind: "document" });
  assert.equal(backs.length, 1);
  assert.equal(backs[0].from.id, "n1");
  const html = renderMarkdownWithWiki(notes[0].body, { notes, documents: docs });
  assert.match(html, /wiki-link/);
  assert.match(html, /d1/);
}

{
  const body = ensureBlockAnchor("linha importante", "linha importante", "zz1");
  assert.match(body, /\^zz1/);
  assert.equal(collectWikiTargets("[[A]] [[B|c]]").length, 2);
}

console.log("obsidian-parse + wiki resolve ok");
