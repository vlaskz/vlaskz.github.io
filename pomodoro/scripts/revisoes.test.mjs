import assert from "node:assert/strict";
import {
  addDays,
  dueReviews,
  gradeReview,
  nextInterval,
  parseIntervals,
  scheduleInitialReviews,
} from "../revisoes.js";

assert.deepEqual(parseIntervals("1/7/15/30/60"), [1, 7, 15, 30, 60]);
assert.equal(addDays("2027-01-02", 1), "2027-01-03");
assert.equal(addDays("2027-01-02", 30), "2027-02-01");

const scheduled = scheduleInitialReviews("topic-1", "2027-01-02", [1, 7, 30]);
assert.deepEqual(scheduled.map((row) => row.dueDay), ["2027-01-03", "2027-01-09", "2027-02-01"]);

const due = dueReviews(
  [
    { id: "a", topicId: "t", dueDay: "2027-01-01", status: "pending" },
    { id: "b", topicId: "t", dueDay: "2027-01-03", status: "pending" },
    { id: "c", topicId: "t", dueDay: "2027-01-02", status: "done" },
  ],
  "2027-01-02"
);
assert.equal(due.length, 1);
assert.equal(due[0].id, "a");

assert.deepEqual(nextInterval({ step: 1, intervalDays: 7 }, "hard", [1, 7, 30]), { days: 1, step: 0 });
assert.deepEqual(nextInterval({ step: 0, intervalDays: 1 }, "easy", [1, 7, 30]), { days: 7, step: 1 });
assert.deepEqual(nextInterval({ step: 1, intervalDays: 7 }, "ok", [1, 7, 30]), { days: 7, step: 1 });

const graded = gradeReview({ topicId: "t", step: 0, intervalDays: 1, ease: 2.5 }, "hard", {
  today: "2027-01-10",
  intervals: [1, 7, 30],
});
assert.equal(graded.done.status, "done");
assert.equal(graded.next.dueDay, "2027-01-11");
assert.equal(graded.next.intervalDays, 1);

console.log("revisoes.test.mjs: ok");
