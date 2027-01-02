import assert from "node:assert/strict";
import { parseSyllabus } from "../edital-parse.js";
import { leafTopics, progressFor, topicsFromSyllabus } from "../edital.js";

const sample = `DIREITO CONSTITUCIONAL
1. Constituição
1.1 Princípios fundamentais
1.2 Direitos fundamentais
a) Direitos individuais
2. Controle de constitucionalidade

MATÉRIA: Matemática
1. Álgebra
1.1 Funções
`;

const tree = parseSyllabus(sample);
assert.equal(tree.length, 2);
assert.equal(tree[0].title, "Direito Constitucional");
assert.equal(tree[0].children[0].title, "Constituição");
assert.equal(tree[0].children[0].children[0].title, "Princípios fundamentais");
assert.equal(tree[0].children[0].children[2].title, "Direitos individuais");
assert.equal(tree[1].title, "Matemática");
assert.equal(tree[1].children[0].children[0].title, "Funções");

const rows = topicsFromSyllabus("plan-1", tree);
const leaves = leafTopics(rows);
assert.ok(leaves.length >= 5);
const progress = progressFor(rows);
assert.equal(progress.studied, 0);
assert.equal(progress.percent, 0);
rows.find((row) => row.title === "Funções").status = "studied";
assert.equal(progressFor(rows).studied, 1);

console.log("edital-parse.test.mjs: ok");
