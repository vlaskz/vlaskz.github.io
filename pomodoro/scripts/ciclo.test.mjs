import assert from "node:assert/strict";
import {
  creditCycle,
  cycleNow,
  scheduleCycleWeek,
  selectCycleItem,
  skipCycle,
  suggestCycleItems,
} from "../ciclo.js";

const planId = "plan-1";
const topics = [
  { id: "dir", planId, parentId: null, title: "Direito Constitucional", sortOrder: 0, status: "unseen" },
  { id: "ctrl", planId, parentId: "dir", title: "Controle de constitucionalidade", sortOrder: 0, status: "unseen" },
  { id: "mat", planId, parentId: null, title: "Matemática", sortOrder: 1, status: "unseen" },
  { id: "fun", planId, parentId: "mat", title: "Funções", sortOrder: 0, status: "unseen" },
];

const items = suggestCycleItems(topics, planId, {
  dir: { weight: 3, difficulty: 4, hours: 0 },
  mat: { weight: 1, difficulty: 2, hours: 1 },
});
assert.equal(items[0].subjectId, "dir");
assert.equal(items[1].minutes, 60);
assert.ok(items[0].minutes > items[1].minutes);

let cycle = { id: "c1", planId, cursor: 0, lap: 1, items };
const now = cycleNow(cycle, topics);
assert.equal(now.subject, "Direito Constitucional");
assert.equal(now.topic, "Controle de constitucionalidade");
assert.match(now.label, /Agora: Direito Constitucional – Controle de constitucionalidade/);

cycle = creditCycle(cycle, { type: "foco", status: "concluida", topicId: "ctrl", actualDurationMs: items[0].minutes * 60000 }, topics);
assert.equal(cycle.cursor, 1);
assert.equal(cycleNow(cycle, topics).subject, "Matemática");

cycle = selectCycleItem(cycle, "dir");
assert.equal(cycle.cursor, 0);
cycle = skipCycle(cycle);
assert.equal(cycle.cursor, 1);

const blocks = scheduleCycleWeek(cycle, [], { from: new Date("2027-01-04T08:00:00") });
assert.ok(blocks.length >= 1);
assert.equal(blocks[0].status, "planned");

console.log("ciclo.test.mjs: ok");
