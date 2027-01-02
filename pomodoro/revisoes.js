/** Spaced reviews: schedule, due queue, and a simplified SM-2 grade. */

export const INTERVALS_KEY = "pomodoro.revisao.intervals.v1";
export const REMINDER_KEY = "pomodoro.revisao.reminder.v1";
export const DEFAULT_INTERVALS = [1, 7, 30];

export function dayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(day, days) {
  const [y, m, d] = String(day).split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  date.setDate(date.getDate() + Number(days || 0));
  return dayKey(date);
}

export function parseIntervals(raw) {
  const parts = String(raw || "")
    .split(/[^\d]+/)
    .map((part) => Math.round(Number(part)))
    .filter((n) => n >= 1 && n <= 365);
  const unique = [...new Set(parts)];
  return unique.length ? unique : DEFAULT_INTERVALS.slice();
}

export function loadIntervals() {
  try {
    return parseIntervals(localStorage.getItem(INTERVALS_KEY) || DEFAULT_INTERVALS.join("/"));
  } catch {
    return DEFAULT_INTERVALS.slice();
  }
}

export function saveIntervals(intervals) {
  const next = parseIntervals(Array.isArray(intervals) ? intervals.join("/") : intervals);
  try {
    localStorage.setItem(INTERVALS_KEY, next.join("/"));
  } catch {
    /* ignore */
  }
  return next;
}

export function loadReminderEnabled() {
  try {
    return localStorage.getItem(REMINDER_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveReminderEnabled(on) {
  try {
    localStorage.setItem(REMINDER_KEY, on ? "1" : "0");
  } catch {
    /* ignore */
  }
}

export function scheduleInitialReviews(topicId, studiedDay, intervals = DEFAULT_INTERVALS) {
  if (!topicId) return [];
  return (intervals || DEFAULT_INTERVALS).map((days, step) => ({
    topicId,
    dueDay: addDays(studiedDay, days),
    intervalDays: days,
    step,
    ease: 2.5,
    status: "pending",
    grade: null,
  }));
}

export function dueReviews(reviews, today = dayKey()) {
  return (reviews || [])
    .filter((row) => !row.deletedAt && row.status === "pending" && String(row.dueDay) <= String(today))
    .sort((a, b) => String(a.dueDay).localeCompare(String(b.dueDay)) || String(a.topicId).localeCompare(String(b.topicId)));
}

export function isOverdue(review, today = dayKey()) {
  return Boolean(review) && String(review.dueDay) < String(today);
}

export function nextInterval(review, grade, intervals = DEFAULT_INTERVALS) {
  const steps = intervals?.length ? intervals : DEFAULT_INTERVALS;
  const step = Math.max(0, Number(review?.step) || 0);
  if (grade === "hard") return { days: steps[0], step: 0 };
  if (grade === "easy") {
    const nextStep = Math.min(steps.length - 1, step + 1);
    const days = nextStep === step ? Math.round((Number(review?.intervalDays) || steps[step] || 1) * 2) : steps[nextStep];
    return { days, step: nextStep };
  }
  const days = steps[Math.min(step, steps.length - 1)] || Number(review?.intervalDays) || steps[0];
  return { days, step };
}

export function gradeReview(review, grade, { today = dayKey(), intervals = DEFAULT_INTERVALS } = {}) {
  const next = nextInterval(review, grade, intervals);
  return {
    done: { ...review, status: "done", grade, updatedAt: new Date().toISOString() },
    next: {
      topicId: review.topicId,
      dueDay: addDays(today, next.days),
      intervalDays: next.days,
      step: next.step,
      ease: grade === "easy" ? Math.min(3, (Number(review.ease) || 2.5) + 0.15) : grade === "hard" ? 1.3 : Number(review.ease) || 2.5,
      status: "pending",
      grade: null,
    },
  };
}
