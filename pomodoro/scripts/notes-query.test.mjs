import assert from "node:assert/strict";
import { filterNotes, groupNotesByTimer } from "../notes-query.js";
import { extractMathSegments, renderMarkdown } from "../markdown.js";

const timers = [
  { id: "t1", name: "Cálculo", subject: "Limites", color: "#111", archived: false, deletedAt: null },
  { id: "t2", name: "História", color: "#222", archived: false, deletedAt: null },
];

const notes = [
  { id: "n1", title: "Derivadas", body: "f'(x)", timerId: "t1", pinned: true, updatedAt: "2026-01-02", links: [] },
  { id: "n2", title: "Guerra", body: "1914", timerId: "t2", pinned: false, updatedAt: "2026-01-03", links: [] },
  { id: "n3", title: "Livre", body: "sem matéria", timerId: null, pinned: false, updatedAt: "2026-01-04", links: [] },
  { id: "n4", title: "gone", body: "x", timerId: "t1", deletedAt: "2026-01-01", links: [] },
];

{
  const all = filterNotes(notes, {});
  assert.equal(all.length, 3);
  assert.equal(filterNotes(notes, { timerId: "t1" }).map((n) => n.id).join(","), "n1");
  assert.equal(filterNotes(notes, { timerId: "__none__" }).map((n) => n.id).join(","), "n3");
  assert.equal(filterNotes(notes, { q: "deriv" }).map((n) => n.id).join(","), "n1");
}

{
  const groups = groupNotesByTimer(filterNotes(notes, {}), timers);
  assert.equal(groups[0].timerId, "t1");
  assert.equal(groups[0].notes[0].id, "n1");
  assert.ok(groups.some((g) => g.key === "__none__"));
}

{
  const { text, math } = extractMathSegments("Energy $E=mc^2$ and $$\\int x$$");
  assert.equal(math.length, 2);
  assert.equal(math.filter((m) => m.display).length, 1);
  assert.equal(math.filter((m) => !m.display).length, 1);
  assert.ok(!text.includes("$E=mc^2$"));
  const html = renderMarkdown("Veja $a+b$", { latex: false });
  assert.match(html, /\$a\+b\$|a\+b/);
}

console.log("notes-query + markdown math extract ok");
