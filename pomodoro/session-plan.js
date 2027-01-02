/** Session-scoped duration plans for the Avulso stage (does not rewrite global settings). */

export const STORAGE_SESSION_PLAN = "pomodoro.sessionPlan.v1";
export const STORAGE_RECENT_PLANS = "pomodoro.sessionPlan.recent.v1";
export const MAX_RECENT_PLANS = 5;

/** @typedef {{
 *   id: string,
 *   label: string,
 *   focus: number,
 *   shortBreak: number,
 *   longBreak: number,
 *   sessionsUntilLong: number,
 *   noBreak: boolean,
 *   custom?: boolean,
 * }} SessionPlan */

/** @type {SessionPlan[]} */
export const SESSION_PRESETS = [
  {
    id: "25-5",
    label: "25 / 5",
    focus: 25,
    shortBreak: 5,
    longBreak: 15,
    sessionsUntilLong: 4,
    noBreak: false,
  },
  {
    id: "50-10",
    label: "50 / 10",
    focus: 50,
    shortBreak: 10,
    longBreak: 20,
    sessionsUntilLong: 2,
    noBreak: false,
  },
  {
    id: "90-15",
    label: "90 / 15",
    focus: 90,
    shortBreak: 15,
    longBreak: 30,
    sessionsUntilLong: 2,
    noBreak: false,
  },
  {
    id: "simulado-60",
    label: "Simulado 1h sem pausa",
    focus: 60,
    shortBreak: 0,
    longBreak: 0,
    sessionsUntilLong: 1,
    noBreak: true,
  },
];

export function clampPlanInt(value, min, max, fallback) {
  const n = Number.parseInt(String(value), 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * @param {Partial<SessionPlan> | null | undefined} raw
 * @returns {SessionPlan}
 */
export function normalizeSessionPlan(raw) {
  const noBreak = Boolean(raw?.noBreak);
  const focus = clampPlanInt(raw?.focus, 1, 240, 25);
  const shortBreak = noBreak ? 0 : clampPlanInt(raw?.shortBreak, 0, 90, 5);
  const longBreak = noBreak ? 0 : clampPlanInt(raw?.longBreak, 0, 120, 15);
  const sessionsUntilLong = noBreak ? 1 : clampPlanInt(raw?.sessionsUntilLong, 1, 12, 4);
  const preset = SESSION_PRESETS.find((p) => p.id === raw?.id);
  const matchesPreset =
    preset &&
    preset.focus === focus &&
    preset.shortBreak === shortBreak &&
    preset.longBreak === longBreak &&
    preset.sessionsUntilLong === sessionsUntilLong &&
    preset.noBreak === noBreak;
  const id = matchesPreset ? preset.id : raw?.custom || !preset ? `custom-${focus}-${shortBreak}-${noBreak ? "nb" : "b"}` : String(raw?.id || "custom");
  const label =
    matchesPreset
      ? preset.label
      : noBreak
        ? `${focus} min sem pausa`
        : `${focus} / ${shortBreak}`;
  return {
    id,
    label,
    focus,
    shortBreak,
    longBreak,
    sessionsUntilLong,
    noBreak,
    custom: !matchesPreset,
  };
}

export function defaultSessionPlan() {
  return normalizeSessionPlan(SESSION_PRESETS[0]);
}

export function loadSessionPlan(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(STORAGE_SESSION_PLAN);
    if (!raw) return defaultSessionPlan();
    return normalizeSessionPlan(JSON.parse(raw));
  } catch {
    return defaultSessionPlan();
  }
}

export function saveSessionPlan(plan, storage = globalThis.localStorage) {
  const normalized = normalizeSessionPlan(plan);
  try {
    storage?.setItem?.(STORAGE_SESSION_PLAN, JSON.stringify(normalized));
  } catch {
    /* ignore */
  }
  return normalized;
}

export function loadRecentPlans(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(STORAGE_RECENT_PLANS);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.map(normalizeSessionPlan).slice(0, MAX_RECENT_PLANS);
  } catch {
    return [];
  }
}

export function rememberRecentPlan(plan, storage = globalThis.localStorage) {
  const normalized = normalizeSessionPlan(plan);
  if (!normalized.custom && SESSION_PRESETS.some((p) => p.id === normalized.id)) {
    return loadRecentPlans(storage);
  }
  const key = `${normalized.focus}|${normalized.shortBreak}|${normalized.longBreak}|${normalized.sessionsUntilLong}|${normalized.noBreak}`;
  const prev = loadRecentPlans(storage).filter((p) => {
    const k = `${p.focus}|${p.shortBreak}|${p.longBreak}|${p.sessionsUntilLong}|${p.noBreak}`;
    return k !== key;
  });
  const next = [normalized, ...prev].slice(0, MAX_RECENT_PLANS);
  try {
    storage?.setItem?.(STORAGE_RECENT_PLANS, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}

/** Minutes for a phase using the session plan (falls back safely). */
export function planPhaseMinutes(plan, phase) {
  const p = normalizeSessionPlan(plan);
  if (phase === "shortBreak") return p.noBreak ? 0 : Math.max(1, p.shortBreak);
  if (phase === "longBreak") return p.noBreak ? 0 : Math.max(1, p.longBreak);
  return Math.max(1, p.focus);
}

export function planSummary(plan) {
  const p = normalizeSessionPlan(plan);
  if (p.noBreak) return `${p.focus} min · sem pausa`;
  return `${p.focus}/${p.shortBreak} · ${p.sessionsUntilLong}× até longa`;
}
