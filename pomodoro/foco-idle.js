/** Idle Foco helpers: honest stats, subject hours, library lists. Real data only. */

export function localDayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function startOfWeekKey(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return localDayKey(d);
}

export function shiftDayKey(key, deltaDays) {
  const [y, m, d] = String(key).split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  date.setDate(date.getDate() + deltaDays);
  return localDayKey(date);
}

function isCompletedFocus(session) {
  return Boolean(session) && !session.deletedAt && session.type === "foco" && session.status === "concluida";
}

export function focusMinutesInRange(sessions, fromKey, toKey) {
  let minutes = 0;
  let count = 0;
  for (const s of sessions || []) {
    if (!isCompletedFocus(s)) continue;
    const key = localDayKey(new Date(s.end || s.start));
    if (key < fromKey || key > toKey) continue;
    count += 1;
    minutes += (Number(s.actualDurationMs) || 0) / 60000;
  }
  return { count, minutes };
}

export function studyDayKeys(sessions) {
  const days = new Set();
  for (const s of sessions || []) {
    if (!isCompletedFocus(s)) continue;
    days.add(localDayKey(new Date(s.end || s.start)));
  }
  return days;
}

/** Consecutive study days ending today, or yesterday if today is still empty. */
export function currentStreak(sessions, today = localDayKey()) {
  const days = studyDayKeys(sessions);
  if (!days.size) return 0;
  let cursor = days.has(today) ? today : shiftDayKey(today, -1);
  if (!days.has(cursor)) return 0;
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = shiftDayKey(cursor, -1);
  }
  return streak;
}

export function lastCompletedFocus(sessions) {
  let latest = null;
  for (const s of sessions || []) {
    if (!isCompletedFocus(s)) continue;
    if (!latest || String(s.end || "") > String(latest.end || "")) latest = s;
  }
  return latest;
}

export function lastStudiedAt(sessions, timerId) {
  let latest = null;
  for (const s of sessions || []) {
    if (!isCompletedFocus(s) || s.timerId !== timerId) continue;
    if (!latest || String(s.end || "") > String(latest)) latest = s.end;
  }
  return latest;
}

export function subjectWeekMinutes(sessions, timerId, weekFrom, weekTo) {
  let minutes = 0;
  for (const s of sessions || []) {
    if (!isCompletedFocus(s) || s.timerId !== timerId) continue;
    const key = localDayKey(new Date(s.end || s.start));
    if (key < weekFrom || key > weekTo) continue;
    minutes += (Number(s.actualDurationMs) || 0) / 60000;
  }
  return minutes;
}

export function formatHoursMinutes(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h && m) return `${h}h ${m}min`;
  if (h) return `${h}h`;
  return `${m} min`;
}

export function oneLinePreview(text, limit = 88) {
  const clean = String(text || "")
    .replace(/[#*_`>\[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return "";
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean;
}

export function sortLibraryItems(items) {
  return [...(items || [])].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
  });
}

export function libraryForTimer(items, timerId) {
  return sortLibraryItems((items || []).filter((row) => !row.deletedAt && row.timerId === timerId));
}

/**
 * Optional future hooks. Other issues fill these without rewriting the idle layout.
 * #80 plan topics, #81 goals, #82 cycle, #84 reviews.
 */
export function readIdleHooks(source = globalThis) {
  const hooks = source?.__pomodoroIdleHooks || {};
  return {
    weeklyGoalMinutes: Number(hooks.weeklyGoalMinutes) > 0 ? Number(hooks.weeklyGoalMinutes) : null,
    dailyGoalMinutes: Number(hooks.dailyGoalMinutes) > 0 ? Number(hooks.dailyGoalMinutes) : null,
    pendingReviews: Array.isArray(hooks.pendingReviews) ? hooks.pendingReviews : null,
    cycleNow: hooks.cycleNow || null,
    topicsForTimer: typeof hooks.topicsForTimer === "function" ? hooks.topicsForTimer : null,
  };
}

export function sequencePreview(plan) {
  if (!plan) return [];
  if (plan.noBreak) return [{ kind: "focus", minutes: plan.focus }];
  const cycles = Math.max(1, Number(plan.sessionsUntilLong) || 1);
  const steps = [];
  for (let i = 0; i < cycles; i += 1) {
    steps.push({ kind: "focus", minutes: plan.focus });
    if (i < cycles - 1) steps.push({ kind: "break", minutes: plan.shortBreak });
    else steps.push({ kind: "long", minutes: plan.longBreak });
  }
  return steps;
}
