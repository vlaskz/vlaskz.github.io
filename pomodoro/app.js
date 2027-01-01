import {
  clearSessions,
  createId,
  deleteSession,
  getAllSessions,
  putSession,
  putSessions,
  replaceSessions,
} from "./db.js";
import {
  buildExportPayload,
  downloadBlob,
  parseImportText,
  sessionsToCsv,
} from "./session-io.js";

const STORAGE_SETTINGS = "pomodoro.settings.v1";
const STORAGE_STATS = "pomodoro.stats.v1";
const STORAGE_THEME = "pomodoro.theme.v1";
const STORAGE_LEGACY_STATS = "pomodoro.stats.legacy.v1";
const CIRCUMFERENCE = 2 * Math.PI * 54;

const DEFAULT_SETTINGS = {
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
  sessionsUntilLong: 4,
  autoStart: false,
  sound: true,
  notifications: false,
};

const PHASES = {
  focus: { label: "Foco", titlePrefix: "Foco", type: "foco" },
  shortBreak: { label: "Pausa curta", titlePrefix: "Pausa", type: "pausa_curta" },
  longBreak: { label: "Pausa longa", titlePrefix: "Pausa longa", type: "pausa_longa" },
};

const STATUS_LABEL = {
  concluida: "Concluída",
  pulada: "Pulada",
  interrompida: "Interrompida",
};

const TYPE_LABEL = {
  foco: "Foco",
  pausa_curta: "Pausa curta",
  pausa_longa: "Pausa longa",
};

const els = {
  phaseLabel: document.getElementById("phase-label"),
  timeDisplay: document.getElementById("time-display"),
  timeAnnounce: document.getElementById("time-announce"),
  ring: document.getElementById("ring-progress"),
  timerWrap: document.querySelector(".timer-wrap"),
  taskField: document.getElementById("task-field"),
  taskLabel: document.getElementById("task-label"),
  btnToggle: document.getElementById("btn-toggle"),
  btnReset: document.getElementById("btn-reset"),
  btnSkip: document.getElementById("btn-skip"),
  sessionMeta: document.getElementById("session-meta"),
  statSessions: document.getElementById("stat-sessions"),
  statMinutes: document.getElementById("stat-minutes"),
  themeToggle: document.getElementById("theme-toggle"),
  settingsOpen: document.getElementById("settings-open"),
  settingsClose: document.getElementById("settings-close"),
  settingsPanel: document.getElementById("settings-panel"),
  settingsForm: document.getElementById("settings-form"),
  settingFocus: document.getElementById("setting-focus"),
  settingShort: document.getElementById("setting-short"),
  settingLong: document.getElementById("setting-long"),
  settingCycle: document.getElementById("setting-cycle"),
  settingAutostart: document.getElementById("setting-autostart"),
  settingSound: document.getElementById("setting-sound"),
  settingNotify: document.getElementById("setting-notify"),
  panelOverlay: document.getElementById("panel-overlay"),
  historyOpen: document.getElementById("history-open"),
  historyClose: document.getElementById("history-close"),
  historyPanel: document.getElementById("history-panel"),
  historyList: document.getElementById("history-list"),
  historyTodayTotal: document.getElementById("history-today-total"),
  historyWeekTotal: document.getElementById("history-week-total"),
  historyClear: document.getElementById("history-clear"),
  exportJson: document.getElementById("export-json"),
  exportCsv: document.getElementById("export-csv"),
  exportIncludeSettings: document.getElementById("export-include-settings"),
  importOpen: document.getElementById("import-open"),
  importModal: document.getElementById("import-modal"),
  importClose: document.getElementById("import-close"),
  importFile: document.getElementById("import-file"),
  importError: document.getElementById("import-error"),
  importPreview: document.getElementById("import-preview"),
  importPreviewText: document.getElementById("import-preview-text"),
  importApplySettings: document.getElementById("import-apply-settings"),
  importMerge: document.getElementById("import-merge"),
  importReplace: document.getElementById("import-replace"),
};

/** @type {typeof DEFAULT_SETTINGS} */
let settings = loadSettings();
/** @type {{ date: string, sessions: number, focusMinutes: number }} */
let stats = loadStats();
let theme = loadTheme();
/** @type {import('./db.js').SessionRecord[]} */
let sessionsCache = [];

let phase = "focus";
let completedFocusInCycle = 0;
let remainingMs = settings.focus * 60 * 1000;
let durationMs = remainingMs;
let running = false;
let endTimestamp = null;
let rafId = null;
let lastAnnouncedMinute = null;
let audioCtx = null;

/** Wall-clock start of the current phase attempt (first Start press). */
let phaseStartedAt = null;
/** Accumulated active ms before the current running segment. */
let elapsedBeforeResumeMs = 0;

/** @type {{ sessions: import('./db.js').SessionRecord[], settings: object | null } | null} */
let pendingImport = null;

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings));
}

function todayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function startOfWeekKey(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  return todayKey(d);
}

function loadStats() {
  const empty = { date: todayKey(), sessions: 0, focusMinutes: 0 };
  try {
    const raw = localStorage.getItem(STORAGE_STATS);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (parsed.date !== todayKey()) return empty;
    return {
      date: parsed.date,
      sessions: Number(parsed.sessions) || 0,
      focusMinutes: Number(parsed.focusMinutes) || 0,
    };
  } catch {
    return empty;
  }
}

function saveStats() {
  localStorage.setItem(STORAGE_STATS, JSON.stringify(stats));
}

function loadTheme() {
  const saved = localStorage.getItem(STORAGE_THEME);
  if (saved === "light" || saved === "dark") return saved;
  return "dark";
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", theme);
  const next = theme === "dark" ? "claro" : "escuro";
  els.themeToggle.setAttribute("aria-label", `Alternar tema ${next}`);
  els.themeToggle.title = `Tema ${next}`;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "dark" ? "#1a1f24" : "#f3efe9");
}

function clampInt(value, min, max, fallback) {
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function phaseDurationMs(p = phase) {
  if (p === "shortBreak") return settings.shortBreak * 60 * 1000;
  if (p === "longBreak") return settings.longBreak * 60 * 1000;
  return settings.focus * 60 * 1000;
}

function formatTime(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatClock(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function formatDayHeading(dayKey) {
  const [y, m, d] = dayKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const today = todayKey();
  const label = date.toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  if (dayKey === today) return `Hoje · ${label}`;
  return label;
}

function updateRing() {
  const progress = durationMs <= 0 ? 0 : remainingMs / durationMs;
  const offset = CIRCUMFERENCE * (1 - progress);
  els.ring.style.strokeDasharray = `${CIRCUMFERENCE}`;
  els.ring.style.strokeDashoffset = `${offset}`;
}

function focusTotalsForRange(sessions, { fromKey, toKey }) {
  let count = 0;
  let minutes = 0;
  for (const s of sessions) {
    if (s.type !== "foco" || s.status !== "concluida") continue;
    const key = todayKey(new Date(s.end));
    if (key < fromKey || key > toKey) continue;
    count += 1;
    minutes += s.actualDurationMs / 60000;
  }
  return { count, minutes: Math.round(minutes) };
}

function readLegacyStatsBonus() {
  try {
    const raw = localStorage.getItem(STORAGE_LEGACY_STATS);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.date !== todayKey()) return null;
    return {
      date: parsed.date,
      sessions: Number(parsed.sessions) || 0,
      focusMinutes: Number(parsed.focusMinutes) || 0,
    };
  } catch {
    return null;
  }
}

function ensureLegacyStatsCaptured() {
  if (localStorage.getItem(STORAGE_LEGACY_STATS) != null) return;
  const current = loadStats();
  localStorage.setItem(
    STORAGE_LEGACY_STATS,
    JSON.stringify({
      date: current.date === todayKey() ? current.date : todayKey(),
      sessions: current.date === todayKey() ? current.sessions : 0,
      focusMinutes: current.date === todayKey() ? current.focusMinutes : 0,
    })
  );
}

function syncStatsFromLog() {
  const today = todayKey();
  const fromLog = focusTotalsForRange(sessionsCache, { fromKey: today, toKey: today });
  const hasTodayLog = sessionsCache.some((s) => todayKey(new Date(s.end)) === today);
  const legacy = readLegacyStatsBonus();

  if (!hasTodayLog) {
    if (stats.date !== today) {
      stats = { date: today, sessions: 0, focusMinutes: 0 };
      saveStats();
    }
    return;
  }

  stats = {
    date: today,
    sessions: fromLog.count + (legacy && legacy.date === today ? legacy.sessions : 0),
    focusMinutes: fromLog.minutes + (legacy && legacy.date === today ? legacy.focusMinutes : 0),
  };
  saveStats();
}

function updateStatsView() {
  syncStatsFromLog();
  els.statSessions.textContent = String(stats.sessions);
  els.statMinutes.textContent = String(Math.round(stats.focusMinutes));
}

function updateSessionMeta() {
  const until = settings.sessionsUntilLong;
  const current = Math.min(completedFocusInCycle + 1, until);
  if (phase === "focus") {
    els.sessionMeta.textContent = `Sessão ${current} de ${until}`;
  } else if (phase === "longBreak") {
    els.sessionMeta.textContent = "Pausa longa após o ciclo";
  } else {
    els.sessionMeta.textContent = `Após sessão ${completedFocusInCycle} de ${until}`;
  }
}

function updateTaskField() {
  const isFocus = phase === "focus";
  els.taskField.hidden = !isFocus;
  els.taskLabel.disabled = running;
}

function render(announce = false) {
  const text = formatTime(remainingMs);
  els.timeDisplay.textContent = text;
  els.phaseLabel.textContent = PHASES[phase].label;
  els.phaseLabel.dataset.phase = phase;
  els.timerWrap.dataset.phase = phase;
  document.title = `${text} — ${PHASES[phase].titlePrefix}`;
  els.btnToggle.textContent = running ? "Pausar" : "Iniciar";
  updateRing();
  updateSessionMeta();
  updateStatsView();
  updateTaskField();

  const minute = Math.floor(Math.max(0, remainingMs) / 60000);
  if (announce || minute !== lastAnnouncedMinute) {
    lastAnnouncedMinute = minute;
    els.timeAnnounce.textContent = `${PHASES[phase].label}: ${text}`;
  }
}

function getRemainingMs() {
  if (running && endTimestamp != null) {
    return Math.max(0, endTimestamp - Date.now());
  }
  return remainingMs;
}

function currentElapsedMs() {
  const remaining = getRemainingMs();
  return Math.max(0, durationMs - remaining);
}

function tick() {
  remainingMs = getRemainingMs();
  render();
  if (remainingMs <= 0) {
    completePhase();
    return;
  }
  rafId = requestAnimationFrame(tick);
}

function start() {
  if (running) return;
  if (remainingMs <= 0) remainingMs = durationMs;
  if (!phaseStartedAt) {
    phaseStartedAt = new Date();
    elapsedBeforeResumeMs = 0;
  } else {
    elapsedBeforeResumeMs = Math.max(0, durationMs - remainingMs);
  }
  running = true;
  endTimestamp = Date.now() + remainingMs;
  els.btnToggle.textContent = "Pausar";
  updateTaskField();
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(tick);
}

function pause() {
  if (!running) return;
  remainingMs = getRemainingMs();
  running = false;
  endTimestamp = null;
  cancelAnimationFrame(rafId);
  rafId = null;
  render(true);
}

function toggle() {
  if (running) pause();
  else start();
}

function resetPhaseTiming() {
  phaseStartedAt = null;
  elapsedBeforeResumeMs = 0;
  durationMs = phaseDurationMs();
  remainingMs = durationMs;
  endTimestamp = null;
  running = false;
  lastAnnouncedMinute = null;
  cancelAnimationFrame(rafId);
  rafId = null;
}

async function logPhase(status) {
  if (!phaseStartedAt && status !== "pulada") {
    // Never started and not an explicit skip — nothing to log.
    if (status === "interrompida") return;
  }

  const end = new Date();
  const start = phaseStartedAt ? new Date(phaseStartedAt) : end;
  let actual = currentElapsedMs();
  if (status === "concluida") {
    actual = Math.max(actual, durationMs);
  }
  if (status === "pulada" && !phaseStartedAt) {
    actual = 0;
  }

  const labelRaw = phase === "focus" ? els.taskLabel.value.trim() : "";
  /** @type {import('./db.js').SessionRecord} */
  const record = {
    id: createId(),
    type: PHASES[phase].type,
    start: start.toISOString(),
    end: end.toISOString(),
    plannedDurationMs: durationMs,
    actualDurationMs: Math.round(actual),
    status,
    label: labelRaw ? labelRaw.slice(0, 120) : null,
  };

  await putSession(record);
  sessionsCache = await getAllSessions();
  syncStatsFromLog();
  if (!els.historyPanel.hidden) renderHistory();
}

async function resetPhase() {
  const hadProgress = phaseStartedAt != null && currentElapsedMs() > 500;
  if (hadProgress) {
    await logPhase("interrompida");
  }
  pause();
  resetPhaseTiming();
  render(true);
}

function ensureAudio() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playChime() {
  if (!settings.sound) return;
  const ctx = ensureAudio();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02 + i * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55 + i * 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.08);
    osc.stop(now + 0.7 + i * 0.1);
  });
}

function notify(title, body) {
  if (!settings.notifications) return;
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    new Notification(title, {
      body,
      icon: "icons/icon-192.png",
      silent: true,
    });
  } catch {
    // Ignore environments that block Notification construction.
  }
}

function advanceFromFocus() {
  completedFocusInCycle += 1;
  if (completedFocusInCycle >= settings.sessionsUntilLong) {
    completedFocusInCycle = 0;
    return "longBreak";
  }
  return "shortBreak";
}

function nextPhase() {
  if (phase === "focus") return advanceFromFocus();
  return "focus";
}

function enterPhase(next, { auto = false } = {}) {
  phase = next;
  resetPhaseTiming();
  render(true);
  if (auto && settings.autoStart) {
    start();
  }
}

async function completePhase() {
  pause();
  remainingMs = 0;
  render(true);
  playChime();

  const finished = PHASES[phase].label;
  await logPhase("concluida");
  if (phase === "focus") {
    els.taskLabel.value = "";
  }
  const upcoming = nextPhase();
  notify(`${finished} concluído`, `Próximo: ${PHASES[upcoming].label}`);
  enterPhase(upcoming, { auto: true });
}

async function skip() {
  pause();
  await logPhase("pulada");
  if (phase === "focus") {
    // Skipping a focus still advances the cycle position, without counting as completed stats
    // (stats come only from concluida via the log).
  }
  const upcoming = nextPhase();
  enterPhase(upcoming, { auto: settings.autoStart });
}

function fillSettingsForm() {
  els.settingFocus.value = String(settings.focus);
  els.settingShort.value = String(settings.shortBreak);
  els.settingLong.value = String(settings.longBreak);
  els.settingCycle.value = String(settings.sessionsUntilLong);
  els.settingAutostart.checked = settings.autoStart;
  els.settingSound.checked = settings.sound;
  els.settingNotify.checked = settings.notifications;
}

function anyPanelOpen() {
  return !els.settingsPanel.hidden || !els.historyPanel.hidden || !els.importModal.hidden;
}

function closeAllPanels() {
  els.settingsPanel.hidden = true;
  els.historyPanel.hidden = true;
  els.importModal.hidden = true;
  els.panelOverlay.hidden = true;
  els.settingsOpen.setAttribute("aria-expanded", "false");
  els.historyOpen.setAttribute("aria-expanded", "false");
  resetImportUi();
}

function openSettings() {
  closeAllPanels();
  fillSettingsForm();
  els.settingsPanel.hidden = false;
  els.panelOverlay.hidden = false;
  els.settingsOpen.setAttribute("aria-expanded", "true");
  els.settingsClose.focus();
}

function closeSettings() {
  els.settingsPanel.hidden = true;
  if (els.historyPanel.hidden && els.importModal.hidden) {
    els.panelOverlay.hidden = true;
  }
  els.settingsOpen.setAttribute("aria-expanded", "false");
  els.settingsOpen.focus();
}

async function openHistory() {
  closeAllPanels();
  sessionsCache = await getAllSessions();
  syncStatsFromLog();
  renderHistory();
  els.historyPanel.hidden = false;
  els.panelOverlay.hidden = false;
  els.historyOpen.setAttribute("aria-expanded", "true");
  els.historyClose.focus();
}

function closeHistory() {
  els.historyPanel.hidden = true;
  if (els.settingsPanel.hidden && els.importModal.hidden) {
    els.panelOverlay.hidden = true;
  }
  els.historyOpen.setAttribute("aria-expanded", "false");
  els.historyOpen.focus();
}

function renderHistory() {
  const today = todayKey();
  const weekStart = startOfWeekKey();
  const todayTotals = focusTotalsForRange(sessionsCache, { fromKey: today, toKey: today });
  const weekTotals = focusTotalsForRange(sessionsCache, { fromKey: weekStart, toKey: today });

  els.historyTodayTotal.textContent = `${todayTotals.count} focos · ${todayTotals.minutes} min`;
  els.historyWeekTotal.textContent = `${weekTotals.count} focos · ${weekTotals.minutes} min`;

  if (!sessionsCache.length) {
    els.historyList.innerHTML = `<p class="history-empty">Nenhuma sessão registrada ainda.</p>`;
    return;
  }

  /** @type {Map<string, import('./db.js').SessionRecord[]>} */
  const groups = new Map();
  for (const session of sessionsCache) {
    const key = todayKey(new Date(session.end));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(session);
  }

  const parts = [];
  for (const [dayKey, items] of groups) {
    const dayFocus = focusTotalsForRange(items, { fromKey: dayKey, toKey: dayKey });
    const registrosLabel = items.length === 1 ? "1 registro" : `${items.length} registros`;
    parts.push(`
      <section class="history-day">
        <header class="history-day-header">
          <h3>${formatDayHeading(dayKey)}</h3>
          <p>${dayFocus.count} focos · ${dayFocus.minutes} min · ${registrosLabel}</p>
        </header>
        <ul class="history-entries">
          ${items
            .map((item) => {
              const mins = Math.round(item.actualDurationMs / 60000);
              const planned = Math.round(item.plannedDurationMs / 60000);
              const label = item.label
                ? `<span class="entry-label">${escapeHtml(item.label)}</span>`
                : "";
              return `
                <li class="history-entry" data-status="${item.status}">
                  <div class="entry-main">
                    <strong>${TYPE_LABEL[item.type] || item.type}</strong>
                    <span class="entry-status">${STATUS_LABEL[item.status] || item.status}</span>
                    ${label}
                    <span class="entry-meta">${formatClock(item.start)}–${formatClock(item.end)} · ${mins} min (planejado ${planned})</span>
                  </div>
                  <button type="button" class="btn btn-ghost btn-compact" data-delete-id="${item.id}" aria-label="Excluir registro">Excluir</button>
                </li>`;
            })
            .join("")}
        </ul>
      </section>`);
  }

  els.historyList.innerHTML = parts.join("");
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function onSettingsSubmit(event) {
  event.preventDefault();

  const next = {
    focus: clampInt(els.settingFocus.value, 1, 120, settings.focus),
    shortBreak: clampInt(els.settingShort.value, 1, 60, settings.shortBreak),
    longBreak: clampInt(els.settingLong.value, 1, 90, settings.longBreak),
    sessionsUntilLong: clampInt(els.settingCycle.value, 1, 12, settings.sessionsUntilLong),
    autoStart: els.settingAutostart.checked,
    sound: els.settingSound.checked,
    notifications: els.settingNotify.checked,
  };

  if (next.notifications && "Notification" in window) {
    if (Notification.permission === "default") {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        next.notifications = false;
        els.settingNotify.checked = false;
      }
    } else if (Notification.permission !== "granted") {
      next.notifications = false;
      els.settingNotify.checked = false;
    }
  }

  settings = next;
  saveSettings();
  closeSettings();
  await resetPhase();
}

function stampFilename(ext) {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return `pomodoro-historico-${stamp}.${ext}`;
}

async function exportJson() {
  sessionsCache = await getAllSessions();
  const includeSettings = els.exportIncludeSettings.checked;
  const payload = buildExportPayload(sessionsCache, {
    includeSettings,
    settings,
  });
  downloadBlob(
    JSON.stringify(payload, null, 2),
    stampFilename("json"),
    "application/json;charset=utf-8"
  );
}

async function exportCsv() {
  sessionsCache = await getAllSessions();
  downloadBlob(sessionsToCsv(sessionsCache), stampFilename("csv"), "text/csv;charset=utf-8");
}

function resetImportUi() {
  pendingImport = null;
  els.importFile.value = "";
  els.importError.hidden = true;
  els.importError.textContent = "";
  els.importPreview.hidden = true;
  els.importPreviewText.textContent = "";
  els.importApplySettings.checked = false;
  els.importApplySettings.disabled = true;
}

function openImportModal() {
  resetImportUi();
  els.importModal.hidden = false;
  els.panelOverlay.hidden = false;
  els.importClose.focus();
}

function closeImportModal() {
  els.importModal.hidden = true;
  resetImportUi();
  if (els.historyPanel.hidden && els.settingsPanel.hidden) {
    els.panelOverlay.hidden = true;
  } else if (!els.historyPanel.hidden) {
    els.historyClose.focus();
  }
}

async function onImportFileChange() {
  els.importError.hidden = true;
  els.importPreview.hidden = true;
  pendingImport = null;

  const file = els.importFile.files && els.importFile.files[0];
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = parseImportText(text);
    pendingImport = { sessions: parsed.sessions, settings: parsed.settings };
    const withSettings = parsed.settings ? " · inclui configurações" : "";
    els.importPreviewText.textContent = `${parsed.sessions.length} sessão(ões) pronta(s) para importar (${parsed.source.toUpperCase()})${withSettings}.`;
    els.importApplySettings.disabled = !parsed.settings;
    els.importApplySettings.checked = Boolean(parsed.settings);
    els.importPreview.hidden = false;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Não foi possível ler o arquivo.";
    els.importError.textContent = msg;
    els.importError.hidden = false;
  }
}

function applyImportedSettings(raw) {
  if (!raw || typeof raw !== "object") return;
  settings = {
    ...DEFAULT_SETTINGS,
    focus: clampInt(raw.focus, 1, 120, settings.focus),
    shortBreak: clampInt(raw.shortBreak, 1, 60, settings.shortBreak),
    longBreak: clampInt(raw.longBreak, 1, 90, settings.longBreak),
    sessionsUntilLong: clampInt(raw.sessionsUntilLong, 1, 12, settings.sessionsUntilLong),
    autoStart: Boolean(raw.autoStart),
    sound: raw.sound !== false,
    notifications: Boolean(raw.notifications),
  };
  saveSettings();
}

async function importMerge() {
  if (!pendingImport) return;
  await putSessions(pendingImport.sessions);
  if (els.importApplySettings.checked && pendingImport.settings) {
    applyImportedSettings(pendingImport.settings);
  }
  sessionsCache = await getAllSessions();
  syncStatsFromLog();
  updateStatsView();
  renderHistory();
  closeImportModal();
}

async function importReplace() {
  if (!pendingImport) return;
  const ok = window.confirm(
    `Substituir todo o histórico por ${pendingImport.sessions.length} sessão(ões) do arquivo? Esta ação não pode ser desfeita.`
  );
  if (!ok) return;
  await replaceSessions(pendingImport.sessions);
  localStorage.setItem(
    STORAGE_LEGACY_STATS,
    JSON.stringify({ date: todayKey(), sessions: 0, focusMinutes: 0 })
  );
  if (els.importApplySettings.checked && pendingImport.settings) {
    applyImportedSettings(pendingImport.settings);
  }
  sessionsCache = await getAllSessions();
  syncStatsFromLog();
  updateStatsView();
  renderHistory();
  closeImportModal();
}

async function onHistoryListClick(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const id = target.getAttribute("data-delete-id");
  if (!id) return;
  const ok = window.confirm("Excluir este registro do histórico?");
  if (!ok) return;
  await deleteSession(id);
  sessionsCache = await getAllSessions();
  syncStatsFromLog();
  updateStatsView();
  renderHistory();
}

async function clearAllHistory() {
  if (!sessionsCache.length) return;
  const ok = window.confirm(
    "Apagar todo o histórico de sessões? Os totais diários serão recalculados. Esta ação não pode ser desfeita."
  );
  if (!ok) return;
  await clearSessions();
  sessionsCache = [];
  localStorage.removeItem(STORAGE_LEGACY_STATS);
  localStorage.setItem(
    STORAGE_LEGACY_STATS,
    JSON.stringify({ date: todayKey(), sessions: 0, focusMinutes: 0 })
  );
  stats = { date: todayKey(), sessions: 0, focusMinutes: 0 };
  saveStats();
  updateStatsView();
  renderHistory();
}

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

function onKeydown(event) {
  if (isTypingTarget(event.target)) return;

  if (event.key === "Escape") {
    if (!els.importModal.hidden) {
      event.preventDefault();
      closeImportModal();
      return;
    }
    if (!els.settingsPanel.hidden) {
      event.preventDefault();
      closeSettings();
      return;
    }
    if (!els.historyPanel.hidden) {
      event.preventDefault();
      closeHistory();
      return;
    }
  }

  if (anyPanelOpen()) return;

  if (event.code === "Space" || event.key === " ") {
    event.preventDefault();
    ensureAudio();
    toggle();
  } else if (event.key === "r" || event.key === "R") {
    event.preventDefault();
    resetPhase();
  } else if (event.key === "s" || event.key === "S") {
    event.preventDefault();
    skip();
  }
}

function onVisibilityChange() {
  if (document.visibilityState === "visible" && running) {
    remainingMs = getRemainingMs();
    if (remainingMs <= 0) completePhase();
    else render();
  }
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Offline caching is best-effort.
    });
  });
}

els.btnToggle.addEventListener("click", () => {
  ensureAudio();
  toggle();
});
els.btnReset.addEventListener("click", () => {
  resetPhase();
});
els.btnSkip.addEventListener("click", () => {
  skip();
});
els.themeToggle.addEventListener("click", () => {
  theme = theme === "dark" ? "light" : "dark";
  localStorage.setItem(STORAGE_THEME, theme);
  applyTheme();
});
els.settingsOpen.addEventListener("click", openSettings);
els.settingsClose.addEventListener("click", closeSettings);
els.historyOpen.addEventListener("click", () => {
  openHistory();
});
els.historyClose.addEventListener("click", closeHistory);
els.panelOverlay.addEventListener("click", () => {
  if (!els.importModal.hidden) closeImportModal();
  else if (!els.settingsPanel.hidden) closeSettings();
  else if (!els.historyPanel.hidden) closeHistory();
});
els.settingsForm.addEventListener("submit", onSettingsSubmit);
els.exportJson.addEventListener("click", () => {
  exportJson();
});
els.exportCsv.addEventListener("click", () => {
  exportCsv();
});
els.importOpen.addEventListener("click", openImportModal);
els.importClose.addEventListener("click", closeImportModal);
els.importFile.addEventListener("change", () => {
  onImportFileChange();
});
els.importMerge.addEventListener("click", () => {
  importMerge();
});
els.importReplace.addEventListener("click", () => {
  importReplace();
});
els.historyClear.addEventListener("click", () => {
  clearAllHistory();
});
els.historyList.addEventListener("click", (event) => {
  onHistoryListClick(event);
});
document.addEventListener("keydown", onKeydown);
document.addEventListener("visibilitychange", onVisibilityChange);

ensureLegacyStatsCaptured();
applyTheme();
els.ring.style.strokeDasharray = `${CIRCUMFERENCE}`;
resetPhaseTiming();
render(true);
registerServiceWorker();

getAllSessions()
  .then((rows) => {
    sessionsCache = rows;
    syncStatsFromLog();
    updateStatsView();
  })
  .catch(() => {
    // IndexedDB may be unavailable in private mode; app still works without history persistence.
  });
