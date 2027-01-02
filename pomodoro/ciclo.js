/** Study cycle: suggest order, pick the next topic, credit time, schedule the week. */

import { childrenOf, descendantsOf } from "./edital.js";

export const ACTIVE_CYCLE_KEY = "pomodoro.ciclo.v1";

export function planSubjects(topics, planId) {
  return (topics || [])
    .filter((row) => !row.deletedAt && row.planId === planId && !row.parentId)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || String(a.title).localeCompare(String(b.title)));
}

export function clampDifficulty(value) {
  const n = Math.round(Number(value) || 3);
  return Math.max(1, Math.min(5, n));
}

export function clampWeight(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(20, n) : 1;
}

function plannedMinutes(weight, difficulty, hours) {
  const h = Number(hours);
  if (Number.isFinite(h) && h > 0) return Math.max(15, Math.round(h * 60));
  return Math.max(15, Math.round(clampWeight(weight) * clampDifficulty(difficulty) * 15));
}

export function suggestCycleItems(topics, planId, prefs = {}) {
  const subjects = planSubjects(topics, planId);
  const scored = subjects.map((subject, index) => {
    const pref = prefs[subject.id] || {};
    const weight = clampWeight(pref.weight);
    const difficulty = clampDifficulty(pref.difficulty);
    return {
      subject,
      index,
      weight,
      difficulty,
      score: weight * difficulty,
      minutes: plannedMinutes(weight, difficulty, pref.hours),
    };
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((row, order) => ({
    id: row.subject.id,
    subjectId: row.subject.id,
    title: row.subject.title,
    weight: row.weight,
    difficulty: row.difficulty,
    minutes: row.minutes,
    doneMinutes: 0,
    order,
  }));
}

export function nextTopicForSubject(topics, subjectId) {
  const rows = (topics || []).filter((row) => !row.deletedAt);
  const subject = rows.find((row) => row.id === subjectId);
  if (!subject) return null;
  const leaves = descendantsOf(rows, subjectId).filter((row) => childrenOf(rows, row.id).length === 0);
  const pool = leaves.length ? leaves : [subject];
  const rank = { unseen: 0, studied: 1, reviewed: 2, mastered: 3 };
  return [...pool].sort((a, b) => (rank[a.status] ?? 0) - (rank[b.status] ?? 0) || (a.sortOrder || 0) - (b.sortOrder || 0))[0] || subject;
}

export function cycleNow(cycle, topics) {
  if (!cycle || cycle.deletedAt || !Array.isArray(cycle.items) || !cycle.items.length) return null;
  const index = Math.max(0, Math.min(cycle.items.length - 1, Number(cycle.cursor) || 0));
  const item = cycle.items[index];
  if (!item) return null;
  const topic = nextTopicForSubject(topics, item.subjectId);
  const subject = item.title || "";
  const topicTitle = topic && topic.id !== item.subjectId ? topic.title : "";
  const minutes = Math.max(15, Number(item.minutes) || 50);
  return {
    subject,
    topic: topicTitle,
    topicId: topic?.id || item.subjectId,
    subjectId: item.subjectId,
    minutes,
    index,
    lap: Number(cycle.lap) || 1,
    label: topicTitle ? `Agora: ${subject} – ${topicTitle} (${minutes} min)` : `Agora: ${subject} (${minutes} min)`,
  };
}

export function topicBelongsToSubject(topics, topicId, subjectId) {
  if (!topicId || !subjectId) return false;
  if (topicId === subjectId) return true;
  const byId = new Map((topics || []).map((row) => [row.id, row]));
  let current = byId.get(topicId);
  let guard = 0;
  while (current?.parentId && guard < 6) {
    if (current.parentId === subjectId) return true;
    current = byId.get(current.parentId);
    guard += 1;
  }
  return false;
}

export function creditCycle(cycle, session, topics) {
  if (!cycle || !session || session.type !== "foco" || session.status !== "concluida") return cycle;
  const now = cycleNow(cycle, topics);
  if (!now || !topicBelongsToSubject(topics, session.topicId, now.subjectId)) return cycle;
  const added = Math.max(0, Math.round((Number(session.actualDurationMs) || 0) / 60000));
  if (!added) return cycle;
  const items = cycle.items.map((item, index) =>
    index === now.index ? { ...item, doneMinutes: (Number(item.doneMinutes) || 0) + added } : item
  );
  const next = { ...cycle, items };
  if ((Number(items[now.index].doneMinutes) || 0) >= (Number(items[now.index].minutes) || 0)) {
    return advanceCycle(next);
  }
  return next;
}

export function advanceCycle(cycle) {
  if (!cycle?.items?.length) return cycle;
  const cursor = (Number(cycle.cursor) || 0) + 1;
  if (cursor < cycle.items.length) return { ...cycle, cursor };
  return {
    ...cycle,
    cursor: 0,
    lap: (Number(cycle.lap) || 1) + 1,
    items: cycle.items.map((item) => ({ ...item, doneMinutes: 0 })),
  };
}

export function skipCycle(cycle) {
  return advanceCycle(cycle);
}

export function selectCycleItem(cycle, subjectId) {
  if (!cycle?.items?.length) return cycle;
  const index = cycle.items.findIndex((item) => item.subjectId === subjectId);
  if (index < 0) return cycle;
  return { ...cycle, cursor: index };
}

export function lapProgress(cycle) {
  const items = cycle?.items || [];
  return items.map((item) => ({
    subjectId: item.subjectId,
    title: item.title,
    doneMinutes: Number(item.doneMinutes) || 0,
    plannedMinutes: Number(item.minutes) || 0,
  }));
}

function overlaps(start, end, rows) {
  return (rows || []).some((row) => {
    if (row.deletedAt || row.status === "cancelled" || row.status === "skipped") return false;
    const a = new Date(row.startsAt).getTime();
    const b = new Date(row.endsAt).getTime();
    return a < end && b > start;
  });
}

export function scheduleCycleWeek(cycle, existing, { from = new Date(), timerIdFor } = {}) {
  if (!cycle?.items?.length) return [];
  const blocks = [];
  const taken = [...(existing || [])];
  const day = new Date(from);
  day.setHours(0, 0, 0, 0);
  const weekEnd = new Date(day);
  const weekday = day.getDay();
  const daysLeft = weekday === 0 ? 1 : 8 - weekday;
  weekEnd.setDate(weekEnd.getDate() + daysLeft);

  let cursorDay = new Date(day);
  if (from.getHours() >= 18) cursorDay.setDate(cursorDay.getDate() + 1);

  const remaining = cycle.items.map((item, index) => {
    const left = Math.max(0, (Number(item.minutes) || 0) - (Number(item.doneMinutes) || 0));
    return { item, index, left: index < (Number(cycle.cursor) || 0) ? 0 : left || (index === (Number(cycle.cursor) || 0) ? Number(item.minutes) || 0 : left) };
  });

  for (const row of remaining) {
    let left = row.left;
    if (left <= 0) continue;
    let guard = 0;
    while (left > 0 && cursorDay < weekEnd && guard < 40) {
      guard += 1;
      const chunk = Math.min(left, Math.max(15, Number(row.item.minutes) || 50));
      let placed = false;
      for (let hour = 9; hour <= 17 && !placed; hour += 1) {
        const start = new Date(cursorDay);
        start.setHours(hour, 0, 0, 0);
        if (start < from) continue;
        const end = new Date(start.getTime() + chunk * 60000);
        if (end.getHours() > 21 && end.getDate() === start.getDate()) continue;
        if (overlaps(start.getTime(), end.getTime(), taken)) continue;
        const topicTitle = row.item.title;
        const block = {
          timerId: timerIdFor?.(row.item.subjectId) || null,
          subject: topicTitle,
          title: topicTitle,
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
          status: "planned",
        };
        blocks.push(block);
        taken.push(block);
        left -= chunk;
        placed = true;
      }
      if (!placed) cursorDay.setDate(cursorDay.getDate() + 1);
    }
  }
  return blocks;
}

export function loadActiveCycleId() {
  try {
    return localStorage.getItem(ACTIVE_CYCLE_KEY) || "";
  } catch {
    return "";
  }
}

export function saveActiveCycleId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_CYCLE_KEY, id);
    else localStorage.removeItem(ACTIVE_CYCLE_KEY);
  } catch {
    /* ignore */
  }
}
