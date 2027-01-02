/** Agenda helpers: ranges, summaries, and block models for focus sessions. */

import { t } from "./i18n.js";

/**
 * @typedef {'day' | 'week' | 'month'} AgendaView
 * @typedef {{
 *   id: string,
 *   title: string,
 *   start: Date,
 *   end: Date,
 *   color: string,
 *   subject: string | null,
 *   timerId: string | null,
 *   session: object | null,
 *   source: 'session' | 'done' | 'scheduled' | 'gcal',
 *   allDay?: boolean,
 * }} AgendaBlock
 */

export function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export function startOfWeek(date, weekStartsOn = 1) {
  const d = startOfDay(date);
  const day = d.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  return addDays(d, -diff);
}

export function startOfMonth(date) {
  const d = startOfDay(date);
  d.setDate(1);
  return d;
}

export function endOfMonth(date) {
  const d = startOfMonth(date);
  d.setMonth(d.getMonth() + 1);
  return addDays(d, -1);
}

/**
 * @param {AgendaView} view
 * @param {Date} anchor
 */
export function rangeForView(view, anchor) {
  if (view === "day") {
    const start = startOfDay(anchor);
    return { start, end: endOfDay(anchor), days: [start] };
  }
  if (view === "month") {
    const monthStart = startOfMonth(anchor);
    const monthEnd = endOfMonth(anchor);
    const gridStart = startOfWeek(monthStart);
    const gridEnd = endOfDay(addDays(startOfWeek(monthEnd), 6));
    const days = [];
    for (let d = new Date(gridStart); d <= gridEnd; d = addDays(d, 1)) days.push(new Date(d));
    return { start: monthStart, end: endOfDay(monthEnd), days, gridStart, gridEnd };
  }
  const start = startOfWeek(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return { start, end: endOfDay(addDays(start, 6)), days };
}

export function shiftAnchor(view, anchor, delta) {
  const d = new Date(anchor);
  if (view === "day") return addDays(d, delta);
  if (view === "month") {
    d.setMonth(d.getMonth() + delta);
    return d;
  }
  return addDays(d, delta * 7);
}

function lowerPt(text, locale = "pt-BR") {
  const raw = String(text || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!String(locale).toLowerCase().startsWith("pt")) return raw;
  return raw
    .replace(/^./, (c) => c.toLowerCase())
    .replace(/\bDe\b/g, "de")
    .replace(/\bDo\b/g, "do")
    .replace(/\bDa\b/g, "da");
}

export function formatAgendaHeading(view, range, locale = "pt-BR") {
  if (view === "day") {
    return lowerPt(
      new Intl.DateTimeFormat(locale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(range.start),
      locale
    );
  }
  if (view === "month") {
    return lowerPt(
      new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(range.start),
      locale
    );
  }
  // Week ranges: "28 de dez. – 3 de jan. de 2027" (year only on the end).
  const start = lowerPt(
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
    }).format(range.start),
    locale
  );
  const end = lowerPt(
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(range.end),
    locale
  );
  return `${start} – ${end}`;
}

export function formatAgendaDayHead(day, locale = "pt-BR") {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" }).format(day).replace(/\.$/, "");
  return `${weekday} ${day.getDate()}`;
}

/**
 * @param {import('./db.js').SessionRecord[]} sessions
 * @param {Map<string, import('./db.js').TimerRecord>} timerMap
 * @param {{ start: Date, end: Date }} range
 * @returns {AgendaBlock[]}
 */
export function sessionsToBlocks(sessions, timerMap, range) {
  const blocks = [];
  for (const session of sessions) {
    if (session.type !== "foco" || session.status !== "concluida") continue;
    const start = new Date(session.start);
    const end = new Date(session.end);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
    if (end < range.start || start > range.end) continue;
    const timer = session.timerId ? timerMap.get(session.timerId) : null;
    const rawSubject = session.subject || timer?.subject || timer?.name || "Geral";
    const subject = rawSubject === "Geral" ? t("timer.defaultName") : rawSubject;
    const color = timer?.color || "#6f4cb0";
    blocks.push({
      id: session.id,
      title: session.label || subject,
      start,
      end,
      color,
      subject,
      timerId: session.timerId || null,
      session,
      // Completed focus logs — distinct from planned scheduled blocks
      source: "done",
    });
  }
  return blocks.sort((a, b) => a.start - b.start);
}

/**
 * @param {AgendaBlock[]} blocks
 */
export function summarizeBySubject(blocks) {
  /** @type {Map<string, { subject: string, ms: number, color: string, count: number }>} */
  const map = new Map();
  for (const block of blocks) {
    if (block.source !== "session" && block.source !== "done") continue;
    const rawKey = block.subject || "Geral";
    const key = rawKey === "Geral" ? t("timer.defaultName") : rawKey;
    const ms = Math.max(0, block.end - block.start);
    const prev = map.get(key) || { subject: key, ms: 0, color: block.color, count: 0 };
    prev.ms += ms;
    prev.count += 1;
    prev.color = block.color || prev.color;
    map.set(key, prev);
  }
  const rows = [...map.values()].sort((a, b) => b.ms - a.ms);
  const totalMs = rows.reduce((sum, row) => sum + row.ms, 0);
  return { rows, totalMs };
}

export function formatDurationShort(ms) {
  const totalMin = Math.round(ms / 60000);
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function hourLabel(hour) {
  return `${String(hour).padStart(2, "0")}:00`;
}

export const SMART_HOUR_START = 6;
export const SMART_HOUR_END = 23;

/** Visible hour window for day/week boards (smart 06–23 or full day). */
export function visibleHourRange(blocks, { fullDay = false } = {}) {
  if (fullDay) return { startHour: 0, endHour: 24, hourCount: 24 };
  let startHour = SMART_HOUR_START;
  let endHour = SMART_HOUR_END;
  for (const block of blocks || []) {
    if (block.allDay) continue;
    const start = block.start instanceof Date ? block.start : new Date(block.start);
    const end = block.end instanceof Date ? block.end : new Date(block.end);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
    const startMin = start.getHours() * 60 + start.getMinutes();
    let endMin = end.getHours() * 60 + end.getMinutes();
    if (end.getSeconds() || end.getMilliseconds()) endMin += 1;
    if (endMin <= startMin) {
      startHour = 0;
      endHour = 24;
      break;
    }
    startHour = Math.min(startHour, Math.floor(startMin / 60));
    endHour = Math.max(endHour, Math.min(24, Math.ceil(endMin / 60)));
  }
  startHour = Math.max(0, Math.min(23, startHour));
  endHour = Math.max(startHour + 1, Math.min(24, endHour));
  return { startHour, endHour, hourCount: endHour - startHour };
}

export function blockStyleForDay(block, dayStart, hourRange) {
  const startHour = hourRange?.startHour ?? 0;
  const endHour = hourRange?.endHour ?? 24;
  const spanMin = Math.max(60, (endHour - startHour) * 60);
  const rangeStartMin = startHour * 60;
  const dayEnd = endOfDay(dayStart);
  const start = block.start < dayStart ? dayStart : block.start;
  const end = block.end > dayEnd ? dayEnd : block.end;
  const startMin = (start - dayStart) / 60000;
  const endMin = Math.max(startMin + 15, (end - dayStart) / 60000);
  const clippedStart = Math.max(startMin, rangeStartMin);
  const clippedEnd = Math.min(endMin, endHour * 60);
  const top = ((clippedStart - rangeStartMin) / spanMin) * 100;
  const height = ((Math.max(clippedStart + 12, clippedEnd) - clippedStart) / spanMin) * 100;
  const safeTop = Math.max(0, Math.min(99, top));
  return {
    top: `${safeTop}%`,
    height: `${Math.min(100 - safeTop, Math.max(1.4, height))}%`,
  };
}

export function nowLineTop(now, hourRange) {
  const startHour = hourRange?.startHour ?? 0;
  const endHour = hourRange?.endHour ?? 24;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const start = startHour * 60;
  const end = endHour * 60;
  if (minutes < start || minutes > end) return null;
  return ((minutes - start) / Math.max(1, end - start)) * 100;
}

/** Snap a pointer Y position in a day column to a Date on that day. */
export function slotTimeFromPointer(dayStart, clientY, rect, hourRange, snapMin = 15) {
  const startHour = hourRange?.startHour ?? 0;
  const endHour = hourRange?.endHour ?? 24;
  const height = Math.max(1, rect.height);
  const ratio = Math.min(1, Math.max(0, (clientY - rect.top) / height));
  const raw = startHour * 60 + ratio * (endHour - startHour) * 60;
  const snapped = Math.round(raw / snapMin) * snapMin;
  const maxMin = endHour * 60 - snapMin;
  const minutes = Math.max(startHour * 60, Math.min(maxMin, snapped));
  const date = startOfDay(dayStart);
  date.setMinutes(minutes);
  return date;
}

export function weekdayLabels(locale = "pt-BR") {
  const base = startOfWeek(new Date());
  return Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: "short" }).format(addDays(base, i))
  );
}
