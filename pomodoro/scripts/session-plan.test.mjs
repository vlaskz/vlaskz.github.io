import assert from "node:assert/strict";
import {
  SESSION_PRESETS,
  normalizeSessionPlan,
  planPhaseMinutes,
  planSummary,
  rememberRecentPlan,
  loadRecentPlans,
  STORAGE_RECENT_PLANS,
} from "../session-plan.js";

const mem = new Map();
const storage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
};

assert.equal(SESSION_PRESETS.length, 4);
assert.equal(SESSION_PRESETS[3].noBreak, true);
assert.equal(SESSION_PRESETS[3].focus, 60);

const custom = normalizeSessionPlan({ focus: 40, shortBreak: 8, noBreak: false, custom: true });
assert.equal(custom.focus, 40);
assert.equal(custom.shortBreak, 8);
assert.equal(custom.custom, true);
assert.match(custom.label, /40 \/ 8/);

const noBreak = normalizeSessionPlan({ focus: 60, noBreak: true });
assert.equal(noBreak.shortBreak, 0);
assert.equal(noBreak.sessionsUntilLong, 1);
assert.equal(planPhaseMinutes(noBreak, "focus"), 60);
assert.equal(planPhaseMinutes(noBreak, "shortBreak"), 0);
assert.match(planSummary(noBreak), /sem pausa/);

rememberRecentPlan(custom, storage);
rememberRecentPlan({ focus: 33, shortBreak: 7, noBreak: false, custom: true }, storage);
const recent = loadRecentPlans(storage);
assert.ok(recent.length >= 2);
assert.equal(recent[0].focus, 33);
assert.ok(storage.getItem(STORAGE_RECENT_PLANS));

// Presets are not stuffed into recent
const before = loadRecentPlans(storage).length;
rememberRecentPlan(SESSION_PRESETS[0], storage);
assert.equal(loadRecentPlans(storage).length, before);

console.log("session-plan.test ok");
