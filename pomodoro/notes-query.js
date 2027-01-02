/** Filter and group notes by timer / subject for the notes pane. */

import { t } from "./i18n.js";

/**
 * @typedef {{ id: string, name?: string, subject?: string, color?: string, archived?: boolean, deletedAt?: string | null }} TimerLike
 * @typedef {{ id: string, title?: string, body?: string, timerId?: string | null, pinned?: boolean, updatedAt?: string, deletedAt?: string | null, links?: { title?: string, url?: string }[] }} NoteLike
 */

/**
 * @param {NoteLike[]} notes
 * @param {{ q?: string, timerId?: string | null }} [opts]
 * @returns {NoteLike[]}
 */
export function filterNotes(notes, opts = {}) {
  const q = String(opts.q || "")
    .trim()
    .toLowerCase();
  const timerId = opts.timerId == null || opts.timerId === "" ? null : String(opts.timerId);
  let rows = (notes || []).filter((n) => n && !n.deletedAt);
  if (timerId === "__none__") {
    rows = rows.filter((n) => !n.timerId);
  } else if (timerId) {
    rows = rows.filter((n) => n.timerId === timerId);
  }
  if (q) {
    rows = rows.filter((n) => {
      const title = String(n.title || "").toLowerCase();
      const body = String(n.body || "").toLowerCase();
      const links = Array.isArray(n.links) ? n.links : [];
      return (
        title.includes(q) ||
        body.includes(q) ||
        links.some(
          (l) =>
            String(l.title || "")
              .toLowerCase()
              .includes(q) ||
            String(l.url || "")
              .toLowerCase()
              .includes(q)
        )
      );
    });
  }
  return rows;
}

/**
 * Group notes under timer buckets (pinned first within each group).
 * @param {NoteLike[]} notes
 * @param {TimerLike[]} timers
 * @returns {{ key: string, timerId: string | null, label: string, color: string, notes: NoteLike[] }[]}
 */
export function groupNotesByTimer(notes, timers) {
  const timerMap = new Map((timers || []).filter((t) => t && !t.deletedAt).map((t) => [t.id, t]));
  /** @type {Map<string, NoteLike[]>} */
  const buckets = new Map();
  const order = [];

  const ensure = (key) => {
    if (!buckets.has(key)) {
      buckets.set(key, []);
      order.push(key);
    }
    return buckets.get(key);
  };

  for (const note of notes || []) {
    if (!note || note.deletedAt) continue;
    const key = note.timerId && timerMap.has(note.timerId) ? note.timerId : "__none__";
    ensure(key).push(note);
  }

  // Prefer active timers first (by sort appearance), then unassigned
  const timerIds = (timers || [])
    .filter((t) => t && !t.deletedAt && !t.archived)
    .map((t) => t.id);
  const sortedKeys = [
    ...timerIds.filter((id) => buckets.has(id)),
    ...order.filter((k) => k !== "__none__" && !timerIds.includes(k)),
    ...(buckets.has("__none__") ? ["__none__"] : []),
  ];

  return sortedKeys.map((key) => {
    const list = (buckets.get(key) || []).slice().sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      const order = (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0);
      if (order) return order;
      return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
    });
    if (key === "__none__") {
      return {
        key,
        timerId: null,
        label: t("notes.filter.none"),
        color: "var(--text-subtle)",
        notes: list,
      };
    }
    const timer = timerMap.get(key);
    const name = timer?.name === "Geral" ? t("timer.defaultName") : timer?.name;
    const subject = timer?.subject === "Geral" ? t("timer.defaultName") : timer?.subject;
    const label = subject ? `${name || t("subjects.fallback")} · ${subject}` : name || t("subjects.fallback");
    return {
      key,
      timerId: key,
      label,
      color: timer?.color || "#4c6ef5",
      notes: list,
    };
  });
}
