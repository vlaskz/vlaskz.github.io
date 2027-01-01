import {
  clearNotes,
  clearSessions,
  createId,
  deleteNote,
  deleteSession,
  getAllNotes,
  getAllSessions,
  nowIso,
  putNote,
  putNotes,
  putSession,
  putSessions,
  replaceNotes,
  replaceSessions,
} from "./db.js";
import {
  buildExportPayload,
  downloadBlob,
  notesToCsv,
  parseImportText,
  sessionsToCsv,
} from "./session-io.js";
import {
  getSession,
  getUser,
  oauthFlags,
  onAuthChange,
  signInWithMagicLink,
  signInWithOAuth,
  signOut,
  userDisplay,
} from "./auth.js";
import {
  isSafeHttpUrl,
  normalizeLinks,
  renderMarkdown,
} from "./markdown.js";
import {
  loadSyncState,
  markUploadOffered,
  noteToRemote,
  probeRlsWhenSignedOut,
  runSync,
  sessionToRemote,
  uploadAllLocal,
  wasUploadOffered,
} from "./sync.js";

const STORAGE_SETTINGS = "pomodoro.settings.v1";
const STORAGE_STATS = "pomodoro.stats.v1";
const STORAGE_THEME = "pomodoro.theme.v1";
const STORAGE_LEGACY_STATS = "pomodoro.stats.legacy.v1";
const STORAGE_SETTINGS_UPDATED = "pomodoro.settings.updatedAt.v1";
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
  syncStatus: document.getElementById("sync-status"),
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
  accountOpen: document.getElementById("account-open"),
  accountClose: document.getElementById("account-close"),
  accountPanel: document.getElementById("account-panel"),
  accountSignedOut: document.getElementById("account-signed-out"),
  accountSignedIn: document.getElementById("account-signed-in"),
  magicForm: document.getElementById("magic-link-form"),
  magicEmail: document.getElementById("magic-email"),
  authError: document.getElementById("auth-error"),
  authSuccess: document.getElementById("auth-success"),
  oauthGithub: document.getElementById("oauth-github"),
  oauthGoogle: document.getElementById("oauth-google"),
  accountAvatar: document.getElementById("account-avatar"),
  accountName: document.getElementById("account-name"),
  accountEmail: document.getElementById("account-email"),
  accountSyncMeta: document.getElementById("account-sync-meta"),
  btnSyncNow: document.getElementById("btn-sync-now"),
  btnUploadLocal: document.getElementById("btn-upload-local"),
  btnSignOut: document.getElementById("btn-sign-out"),
  notesOpen: document.getElementById("notes-open"),
  notesClose: document.getElementById("notes-close"),
  notesPanel: document.getElementById("notes-panel"),
  notesSearch: document.getElementById("notes-search"),
  noteNew: document.getElementById("note-new"),
  noteEditor: document.getElementById("note-editor"),
  noteTitle: document.getElementById("note-title"),
  noteBody: document.getElementById("note-body"),
  noteSession: document.getElementById("note-session"),
  notePinned: document.getElementById("note-pinned"),
  noteLinksList: document.getElementById("note-links-list"),
  noteLinkTitle: document.getElementById("note-link-title"),
  noteLinkUrl: document.getElementById("note-link-url"),
  noteLinkAdd: document.getElementById("note-link-add"),
  noteLinkError: document.getElementById("note-link-error"),
  notePreviewBody: document.getElementById("note-preview-body"),
  noteCancel: document.getElementById("note-cancel"),
  noteDelete: document.getElementById("note-delete"),
  notesList: document.getElementById("notes-list"),
  historyOpen: document.getElementById("history-open"),
  historyClose: document.getElementById("history-close"),
  historyPanel: document.getElementById("history-panel"),
  historyList: document.getElementById("history-list"),
  historyTodayTotal: document.getElementById("history-today-total"),
  historyWeekTotal: document.getElementById("history-week-total"),
  historyClear: document.getElementById("history-clear"),
  exportJson: document.getElementById("export-json"),
  exportCsv: document.getElementById("export-csv"),
  exportNotesCsv: document.getElementById("export-notes-csv"),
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

let settings = loadSettings();
let settingsUpdatedAt = localStorage.getItem(STORAGE_SETTINGS_UPDATED) || nowIso();
let stats = loadStats();
let theme = loadTheme();
/** @type {import('./db.js').SessionRecord[]} */
let sessionsCache = [];
/** @type {import('./db.js').NoteRecord[]} */
let notesCache = [];
/** @type {import('@supabase/supabase-js').User | null} */
let currentUser = null;

let phase = "focus";
let completedFocusInCycle = 0;
let remainingMs = settings.focus * 60 * 1000;
let durationMs = remainingMs;
let running = false;
let endTimestamp = null;
let rafId = null;
let lastAnnouncedMinute = null;
let audioCtx = null;
let phaseStartedAt = null;
let lastLoggedSessionId = null;
let syncTimer = null;
let syncing = false;

/** @type {{ sessions: import('./db.js').SessionRecord[], notes: import('./db.js').NoteRecord[], settings: object | null, source: string } | null} */
let pendingImport = null;

/** @type {{ id: string | null, links: import('./db.js').NoteLink[] }} */
let noteDraft = { id: null, links: [] };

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
  settingsUpdatedAt = nowIso();
  localStorage.setItem(STORAGE_SETTINGS_UPDATED, settingsUpdatedAt);
}

function todayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function startOfWeekKey(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = (d.getDay() + 6) % 7;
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
  return saved === "light" || saved === "dark" ? saved : "dark";
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", theme);
  const next = theme === "dark" ? "claro" : "escuro";
  els.themeToggle.setAttribute("aria-label", `Alternar tema ${next}`);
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
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function formatDayHeading(dayKey) {
  const [y, m, d] = dayKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const label = date.toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  return dayKey === todayKey() ? `Hoje · ${label}` : label;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function updateRing() {
  const progress = durationMs <= 0 ? 0 : remainingMs / durationMs;
  els.ring.style.strokeDasharray = `${CIRCUMFERENCE}`;
  els.ring.style.strokeDashoffset = `${CIRCUMFERENCE * (1 - progress)}`;
}

function focusTotalsForRange(sessions, { fromKey, toKey }) {
  let count = 0;
  let minutes = 0;
  for (const s of sessions) {
    if (s.type !== "foco" || s.status !== "concluida" || s.deletedAt) continue;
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
  const hasTodayLog = sessionsCache.some((s) => !s.deletedAt && todayKey(new Date(s.end)) === today);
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
  if (phase === "focus") els.sessionMeta.textContent = `Sessão ${current} de ${until}`;
  else if (phase === "longBreak") els.sessionMeta.textContent = "Pausa longa após o ciclo";
  else els.sessionMeta.textContent = `Após sessão ${completedFocusInCycle} de ${until}`;
}

function updateTaskField() {
  els.taskField.hidden = phase !== "focus";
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
  if (running && endTimestamp != null) return Math.max(0, endTimestamp - Date.now());
  return remainingMs;
}

function currentElapsedMs() {
  return Math.max(0, durationMs - getRemainingMs());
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
  if (!phaseStartedAt) phaseStartedAt = new Date();
  running = true;
  endTimestamp = Date.now() + remainingMs;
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
  durationMs = phaseDurationMs();
  remainingMs = durationMs;
  endTimestamp = null;
  running = false;
  lastAnnouncedMinute = null;
  cancelAnimationFrame(rafId);
  rafId = null;
}

async function refreshCaches() {
  sessionsCache = await getAllSessions();
  notesCache = await getAllNotes();
  syncStatsFromLog();
  updateStatsView();
}

async function logPhase(status) {
  if (!phaseStartedAt && status !== "pulada") {
    if (status === "interrompida") return null;
  }
  const end = new Date();
  const startAt = phaseStartedAt ? new Date(phaseStartedAt) : end;
  let actual = currentElapsedMs();
  if (status === "concluida") actual = Math.max(actual, durationMs);
  if (status === "pulada" && !phaseStartedAt) actual = 0;
  const labelRaw = phase === "focus" ? els.taskLabel.value.trim() : "";
  const record = {
    id: createId(),
    type: PHASES[phase].type,
    start: startAt.toISOString(),
    end: end.toISOString(),
    plannedDurationMs: durationMs,
    actualDurationMs: Math.round(actual),
    status,
    label: labelRaw ? labelRaw.slice(0, 120) : null,
    updatedAt: nowIso(),
    deletedAt: null,
  };
  await putSession(record);
  lastLoggedSessionId = record.id;
  await refreshCaches();
  if (!els.historyPanel.hidden) renderHistory();
  scheduleSync();
  return record;
}

async function resetPhase() {
  const hadProgress = phaseStartedAt != null && currentElapsedMs() > 500;
  if (hadProgress) await logPhase("interrompida");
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
  if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
}

function playChime() {
  if (!settings.sound) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99].forEach((freq, i) => {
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
  if (!settings.notifications || !("Notification" in window) || Notification.permission !== "granted") return;
  try {
    new Notification(title, { body, icon: "icons/icon-192.png", silent: true });
  } catch {
    /* ignore */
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
  return phase === "focus" ? advanceFromFocus() : "focus";
}

function enterPhase(next, { auto = false } = {}) {
  phase = next;
  resetPhaseTiming();
  render(true);
  if (auto && settings.autoStart) start();
}

async function completePhase() {
  pause();
  remainingMs = 0;
  render(true);
  playChime();
  const finished = PHASES[phase].label;
  await logPhase("concluida");
  if (phase === "focus") els.taskLabel.value = "";
  const upcoming = nextPhase();
  notify(`${finished} concluído`, `Próximo: ${PHASES[upcoming].label}`);
  enterPhase(upcoming, { auto: true });
}

async function skip() {
  pause();
  await logPhase("pulada");
  enterPhase(nextPhase(), { auto: settings.autoStart });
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
  return (
    !els.settingsPanel.hidden ||
    !els.historyPanel.hidden ||
    !els.importModal.hidden ||
    !els.accountPanel.hidden ||
    !els.notesPanel.hidden
  );
}

function closeAllPanels() {
  els.settingsPanel.hidden = true;
  els.historyPanel.hidden = true;
  els.importModal.hidden = true;
  els.accountPanel.hidden = true;
  els.notesPanel.hidden = true;
  els.panelOverlay.hidden = true;
  els.settingsOpen.setAttribute("aria-expanded", "false");
  els.historyOpen.setAttribute("aria-expanded", "false");
  els.accountOpen.setAttribute("aria-expanded", "false");
  els.notesOpen.setAttribute("aria-expanded", "false");
  resetImportUi();
}

function openPanel(panel, openBtn, closeBtn) {
  closeAllPanels();
  panel.hidden = false;
  els.panelOverlay.hidden = false;
  openBtn.setAttribute("aria-expanded", "true");
  closeBtn.focus();
}

function closePanel(panel, openBtn) {
  panel.hidden = true;
  openBtn.setAttribute("aria-expanded", "false");
  if (
    els.settingsPanel.hidden &&
    els.historyPanel.hidden &&
    els.importModal.hidden &&
    els.accountPanel.hidden &&
    els.notesPanel.hidden
  ) {
    els.panelOverlay.hidden = true;
  }
  openBtn.focus();
}

function openSettings() {
  fillSettingsForm();
  openPanel(els.settingsPanel, els.settingsOpen, els.settingsClose);
}

function closeSettings() {
  closePanel(els.settingsPanel, els.settingsOpen);
}

async function openHistory() {
  await refreshCaches();
  renderHistory();
  openPanel(els.historyPanel, els.historyOpen, els.historyClose);
}

function closeHistory() {
  closePanel(els.historyPanel, els.historyOpen);
}

function notesForSession(sessionId) {
  return notesCache.filter((n) => n.sessionId === sessionId);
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
              const label = item.label ? `<span class="entry-label">${escapeHtml(item.label)}</span>` : "";
              const linked = notesForSession(item.id);
              const notesHtml = linked.length
                ? `<ul class="entry-notes">${linked
                    .map(
                      (n) =>
                        `<li><button type="button" class="linkish" data-open-note="${n.id}">${escapeHtml(n.title || "Sem título")}</button></li>`
                    )
                    .join("")}</ul>`
                : "";
              return `
                <li class="history-entry" data-status="${item.status}">
                  <div class="entry-main">
                    <strong>${TYPE_LABEL[item.type] || item.type}</strong>
                    <span class="entry-status">${STATUS_LABEL[item.status] || item.status}</span>
                    ${label}
                    <span class="entry-meta">${formatClock(item.start)}–${formatClock(item.end)} · ${mins} min (planejado ${planned})</span>
                    ${notesHtml}
                  </div>
                  <div class="entry-actions">
                    <button type="button" class="btn btn-ghost btn-compact" data-note-session="${item.id}">Nota</button>
                    <button type="button" class="btn btn-ghost btn-compact" data-delete-id="${item.id}" aria-label="Excluir registro">Excluir</button>
                  </div>
                </li>`;
            })
            .join("")}
        </ul>
      </section>`);
  }
  els.historyList.innerHTML = parts.join("");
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
  scheduleSync();
}

function stampFilename(prefix, ext) {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return `${prefix}-${stamp}.${ext}`;
}

async function exportJson() {
  await refreshCaches();
  const payload = buildExportPayload(sessionsCache, {
    includeSettings: els.exportIncludeSettings.checked,
    settings,
    notes: notesCache,
  });
  downloadBlob(JSON.stringify(payload, null, 2), stampFilename("pomodoro-backup", "json"), "application/json;charset=utf-8");
}

async function exportCsv() {
  await refreshCaches();
  downloadBlob(sessionsToCsv(sessionsCache), stampFilename("pomodoro-sessoes", "csv"), "text/csv;charset=utf-8");
}

async function exportNotesCsv() {
  await refreshCaches();
  downloadBlob(notesToCsv(notesCache), stampFilename("pomodoro-notas", "csv"), "text/csv;charset=utf-8");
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
  if (els.historyPanel.hidden && els.settingsPanel.hidden && els.accountPanel.hidden && els.notesPanel.hidden) {
    els.panelOverlay.hidden = true;
  }
}

async function onImportFileChange() {
  els.importError.hidden = true;
  els.importPreview.hidden = true;
  pendingImport = null;
  const file = els.importFile.files && els.importFile.files[0];
  if (!file) return;
  try {
    const parsed = parseImportText(await file.text());
    pendingImport = {
      sessions: parsed.sessions,
      notes: parsed.notes,
      settings: parsed.settings,
      source: parsed.source,
    };
    els.importPreviewText.textContent = `${parsed.sessions.length} sessão(ões) e ${parsed.notes.length} nota(s) (${parsed.source}).`;
    els.importApplySettings.disabled = !parsed.settings;
    els.importApplySettings.checked = Boolean(parsed.settings);
    els.importPreview.hidden = false;
  } catch (err) {
    els.importError.textContent = err instanceof Error ? err.message : "Não foi possível ler o arquivo.";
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
  if (pendingImport.sessions.length) await putSessions(pendingImport.sessions);
  if (pendingImport.notes.length) await putNotes(pendingImport.notes);
  if (els.importApplySettings.checked && pendingImport.settings) applyImportedSettings(pendingImport.settings);
  await refreshCaches();
  renderHistory();
  if (!els.notesPanel.hidden) renderNotesList();
  closeImportModal();
  scheduleSync();
}

async function importReplace() {
  if (!pendingImport) return;
  const ok = window.confirm(
    `Substituir dados locais por ${pendingImport.sessions.length} sessão(ões) e ${pendingImport.notes.length} nota(s)?`
  );
  if (!ok) return;
  if (pendingImport.source === "notes-csv" || (pendingImport.sessions.length === 0 && pendingImport.notes.length > 0)) {
    await replaceNotes(pendingImport.notes);
  } else if (pendingImport.notes.length === 0 && pendingImport.sessions.length > 0 && pendingImport.source === "csv") {
    await replaceSessions(pendingImport.sessions);
  } else {
    await replaceSessions(pendingImport.sessions);
    await replaceNotes(pendingImport.notes);
  }
  localStorage.setItem(STORAGE_LEGACY_STATS, JSON.stringify({ date: todayKey(), sessions: 0, focusMinutes: 0 }));
  if (els.importApplySettings.checked && pendingImport.settings) applyImportedSettings(pendingImport.settings);
  await refreshCaches();
  renderHistory();
  if (!els.notesPanel.hidden) renderNotesList();
  closeImportModal();
  scheduleSync();
}

async function onHistoryListClick(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const deleteId = target.getAttribute("data-delete-id");
  if (deleteId) {
    if (!window.confirm("Excluir este registro do histórico?")) return;
    await deleteSession(deleteId);
    await refreshCaches();
    renderHistory();
    scheduleSync();
    return;
  }
  const noteSession = target.getAttribute("data-note-session");
  if (noteSession) {
    closeHistory();
    await openNotes();
    startNoteEditor({ sessionId: noteSession });
    return;
  }
  const openNote = target.getAttribute("data-open-note");
  if (openNote) {
    closeHistory();
    await openNotes();
    const note = notesCache.find((n) => n.id === openNote);
    if (note) startNoteEditor(note);
  }
}

async function clearAllHistory() {
  if (!sessionsCache.length && !notesCache.length) return;
  if (!window.confirm("Apagar todo o histórico e notas? Esta ação marca os itens como excluídos.")) return;
  await clearSessions();
  await clearNotes();
  localStorage.setItem(STORAGE_LEGACY_STATS, JSON.stringify({ date: todayKey(), sessions: 0, focusMinutes: 0 }));
  await refreshCaches();
  renderHistory();
  scheduleSync();
}

/* -------------------- Auth / sync -------------------- */

function setAuthMessage(errorText, successText) {
  els.authError.hidden = !errorText;
  els.authError.textContent = errorText || "";
  els.authSuccess.hidden = !successText;
  els.authSuccess.textContent = successText || "";
}

function renderAccount() {
  const flags = oauthFlags();
  els.oauthGithub.hidden = !flags.github;
  els.oauthGithub.disabled = !flags.github;
  els.oauthGoogle.hidden = !flags.google;
  els.oauthGoogle.disabled = !flags.google;

  if (!currentUser) {
    els.accountSignedOut.hidden = false;
    els.accountSignedIn.hidden = true;
    els.syncStatus.textContent = "";
    return;
  }

  const display = userDisplay(currentUser);
  els.accountSignedOut.hidden = true;
  els.accountSignedIn.hidden = false;
  els.accountEmail.textContent = display.email || "Conta conectada";
  els.accountName.textContent = display.name || "Usuário";
  if (display.avatar) {
    els.accountAvatar.src = display.avatar;
    els.accountAvatar.hidden = false;
  } else {
    els.accountAvatar.hidden = true;
  }
  const sync = loadSyncState();
  els.accountSyncMeta.textContent = sync.lastSyncAt
    ? `Última sync: ${new Date(sync.lastSyncAt).toLocaleString("pt-BR")}${sync.lastError ? ` · erro: ${sync.lastError}` : ""}`
    : "Ainda não sincronizado.";
  els.syncStatus.textContent = syncing ? "Sincronizando…" : sync.lastError ? "Sync com erro (toque em Conta)" : "Conta conectada";
}

async function openAccount() {
  renderAccount();
  openPanel(els.accountPanel, els.accountOpen, els.accountClose);
}

function closeAccount() {
  closePanel(els.accountPanel, els.accountOpen);
}

async function handleAuthUser(user, { offerUpload = false } = {}) {
  currentUser = user;
  renderAccount();
  if (!user) return;
  if (offerUpload && !wasUploadOffered()) {
    const localCount = sessionsCache.length + notesCache.length;
    if (localCount > 0) {
      const ok = window.confirm(
        `Encontramos ${sessionsCache.length} sessão(ões) e ${notesCache.length} nota(s) neste dispositivo. Enviar para a nuvem agora?`
      );
      markUploadOffered();
      if (ok) {
        await uploadAllLocal({ settings: { ...settings, _updatedAt: settingsUpdatedAt } });
      }
    } else {
      markUploadOffered();
    }
  }
  await doSync();
}

async function doSync() {
  if (!currentUser || syncing) return;
  syncing = true;
  renderAccount();
  const result = await runSync({
    settings: { ...settings, _updatedAt: settingsUpdatedAt },
    onSettingsFromRemote: (remoteSettings) => {
      settings = { ...DEFAULT_SETTINGS, ...remoteSettings };
      saveSettings();
      resetPhaseTiming();
      render(true);
    },
  });
  syncing = false;
  await refreshCaches();
  if (!els.historyPanel.hidden) renderHistory();
  if (!els.notesPanel.hidden) renderNotesList();
  renderAccount();
  if (!result.ok && result.code !== "SIGNED_OUT") {
    els.syncStatus.textContent = `Falha na sync: ${result.error}`;
  }
  return result;
}

function scheduleSync() {
  if (!currentUser) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    doSync();
  }, 1200);
}

/* -------------------- Notes -------------------- */

async function openNotes() {
  await refreshCaches();
  hideNoteEditor();
  renderNotesList();
  openPanel(els.notesPanel, els.notesOpen, els.notesClose);
}

function closeNotes() {
  hideNoteEditor();
  closePanel(els.notesPanel, els.notesOpen);
}

function hideNoteEditor() {
  els.noteEditor.hidden = true;
  noteDraft = { id: null, links: [] };
  els.noteDelete.hidden = true;
}

function fillNoteSessionOptions(selectedId = "") {
  const options = [`<option value="">Nenhuma</option>`];
  for (const s of sessionsCache.slice(0, 80)) {
    const label = `${TYPE_LABEL[s.type]} · ${formatClock(s.start)} · ${s.label || STATUS_LABEL[s.status]}`;
    options.push(
      `<option value="${s.id}" ${s.id === selectedId ? "selected" : ""}>${escapeHtml(label)}</option>`
    );
  }
  if (lastLoggedSessionId && !sessionsCache.some((s) => s.id === lastLoggedSessionId)) {
    options.push(`<option value="${lastLoggedSessionId}">Sessão atual</option>`);
  }
  els.noteSession.innerHTML = options.join("");
}

function renderNoteLinksEditor() {
  if (!noteDraft.links.length) {
    els.noteLinksList.innerHTML = `<p class="history-hint">Nenhum link adicionado.</p>`;
    return;
  }
  els.noteLinksList.innerHTML = noteDraft.links
    .map(
      (link, index) => `
      <div class="note-link-row">
        <a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.title)}</a>
        <button type="button" class="btn btn-ghost btn-compact" data-remove-link="${index}">Remover</button>
      </div>`
    )
    .join("");
}

function updateNotePreview() {
  els.notePreviewBody.innerHTML = renderMarkdown(els.noteBody.value || "");
}

function startNoteEditor(note = {}) {
  noteDraft = {
    id: note.id || null,
    links: normalizeLinks(note.links || []),
  };
  els.noteEditor.hidden = false;
  els.noteTitle.value = note.title || "";
  els.noteBody.value = note.body || "";
  els.notePinned.checked = Boolean(note.pinned);
  fillNoteSessionOptions(note.sessionId || lastLoggedSessionId || "");
  if (note.sessionId) els.noteSession.value = note.sessionId;
  else if (!note.id && lastLoggedSessionId) els.noteSession.value = lastLoggedSessionId;
  els.noteDelete.hidden = !note.id;
  renderNoteLinksEditor();
  updateNotePreview();
  els.noteTitle.focus();
}

function renderNotesList() {
  const q = els.notesSearch.value.trim().toLowerCase();
  let rows = notesCache;
  if (q) {
    rows = rows.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        n.links.some((l) => l.title.toLowerCase().includes(q) || l.url.toLowerCase().includes(q))
    );
  }
  if (!rows.length) {
    els.notesList.innerHTML = `<p class="history-empty">${q ? "Nenhuma nota encontrada." : "Nenhuma nota ainda."}</p>`;
    return;
  }
  els.notesList.innerHTML = rows
    .map((n) => {
      const snippet = (n.body || "").slice(0, 140);
      const pin = n.pinned ? `<span class="entry-status" data-status="concluida">Fixada</span>` : "";
      const session = n.sessionId
        ? `<span class="entry-meta">Sessão ${escapeHtml(n.sessionId.slice(0, 8))}…</span>`
        : "";
      return `
        <article class="note-card">
          <header>
            <h3>${escapeHtml(n.title || "Sem título")}</h3>
            ${pin}
          </header>
          <div class="markdown-body note-snippet">${renderMarkdown(snippet)}</div>
          ${session}
          <div class="import-actions">
            <button type="button" class="btn btn-secondary btn-compact" data-edit-note="${n.id}">Editar</button>
          </div>
        </article>`;
    })
    .join("");
}

async function saveNote(event) {
  event.preventDefault();
  const title = els.noteTitle.value.trim();
  if (!title) return;
  const now = nowIso();
  const record = {
    id: noteDraft.id || createId(),
    sessionId: els.noteSession.value || null,
    title,
    body: els.noteBody.value,
    links: normalizeLinks(noteDraft.links),
    pinned: els.notePinned.checked,
    createdAt: noteDraft.id
      ? notesCache.find((n) => n.id === noteDraft.id)?.createdAt || now
      : now,
    updatedAt: now,
    deletedAt: null,
  };
  await putNote(record);
  await refreshCaches();
  hideNoteEditor();
  renderNotesList();
  scheduleSync();
}

async function deleteCurrentNote() {
  if (!noteDraft.id) return;
  if (!window.confirm("Excluir esta nota?")) return;
  await deleteNote(noteDraft.id);
  await refreshCaches();
  hideNoteEditor();
  renderNotesList();
  scheduleSync();
}

/* -------------------- misc -------------------- */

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
    if (!els.accountPanel.hidden) {
      event.preventDefault();
      closeAccount();
      return;
    }
    if (!els.notesPanel.hidden) {
      event.preventDefault();
      closeNotes();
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

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

/* events */
els.btnToggle.addEventListener("click", () => {
  ensureAudio();
  toggle();
});
els.btnReset.addEventListener("click", () => resetPhase());
els.btnSkip.addEventListener("click", () => skip());
els.themeToggle.addEventListener("click", () => {
  theme = theme === "dark" ? "light" : "dark";
  localStorage.setItem(STORAGE_THEME, theme);
  applyTheme();
});
els.settingsOpen.addEventListener("click", openSettings);
els.settingsClose.addEventListener("click", closeSettings);
els.historyOpen.addEventListener("click", () => openHistory());
els.historyClose.addEventListener("click", closeHistory);
els.accountOpen.addEventListener("click", () => openAccount());
els.accountClose.addEventListener("click", closeAccount);
els.notesOpen.addEventListener("click", () => openNotes());
els.notesClose.addEventListener("click", closeNotes);
els.panelOverlay.addEventListener("click", () => {
  if (!els.importModal.hidden) closeImportModal();
  else if (!els.settingsPanel.hidden) closeSettings();
  else if (!els.accountPanel.hidden) closeAccount();
  else if (!els.notesPanel.hidden) closeNotes();
  else if (!els.historyPanel.hidden) closeHistory();
});
els.settingsForm.addEventListener("submit", onSettingsSubmit);
els.exportJson.addEventListener("click", () => exportJson());
els.exportCsv.addEventListener("click", () => exportCsv());
els.exportNotesCsv.addEventListener("click", () => exportNotesCsv());
els.importOpen.addEventListener("click", openImportModal);
els.importClose.addEventListener("click", closeImportModal);
els.importFile.addEventListener("change", () => onImportFileChange());
els.importMerge.addEventListener("click", () => importMerge());
els.importReplace.addEventListener("click", () => importReplace());
els.historyClear.addEventListener("click", () => clearAllHistory());
els.historyList.addEventListener("click", (event) => onHistoryListClick(event));

els.magicForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setAuthMessage("", "");
  try {
    await signInWithMagicLink(els.magicEmail.value);
    setAuthMessage("", "Link enviado. Confira seu e-mail para entrar.");
  } catch (err) {
    setAuthMessage(err instanceof Error ? err.message : "Falha ao enviar o link.", "");
  }
});
els.oauthGithub.addEventListener("click", async () => {
  try {
    await signInWithOAuth("github");
  } catch (err) {
    setAuthMessage(err instanceof Error ? err.message : "Falha no GitHub.", "");
  }
});
els.oauthGoogle.addEventListener("click", async () => {
  try {
    await signInWithOAuth("google");
  } catch (err) {
    setAuthMessage(err instanceof Error ? err.message : "Falha no Google.", "");
  }
});
els.btnSignOut.addEventListener("click", async () => {
  await signOut();
  currentUser = null;
  renderAccount();
});
els.btnSyncNow.addEventListener("click", () => doSync());
els.btnUploadLocal.addEventListener("click", async () => {
  try {
    const result = await uploadAllLocal({ settings: { ...settings, _updatedAt: settingsUpdatedAt } });
    els.accountSyncMeta.textContent = `Enviado: ${result.sessions} sessões, ${result.notes} notas.`;
  } catch (err) {
    els.accountSyncMeta.textContent = err instanceof Error ? err.message : "Falha no envio.";
  }
});

els.noteNew.addEventListener("click", () => startNoteEditor({ sessionId: lastLoggedSessionId }));
els.noteCancel.addEventListener("click", hideNoteEditor);
els.noteEditor.addEventListener("submit", (event) => saveNote(event));
els.noteDelete.addEventListener("click", () => deleteCurrentNote());
els.noteBody.addEventListener("input", updateNotePreview);
els.notesSearch.addEventListener("input", renderNotesList);
els.notesList.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const id = target.getAttribute("data-edit-note");
  if (!id) return;
  const note = notesCache.find((n) => n.id === id);
  if (note) startNoteEditor(note);
});
els.noteLinkAdd.addEventListener("click", () => {
  els.noteLinkError.hidden = true;
  const title = els.noteLinkTitle.value.trim();
  const url = els.noteLinkUrl.value.trim();
  if (!title || !isSafeHttpUrl(url)) {
    els.noteLinkError.textContent = "Informe um título e uma URL http(s) válida.";
    els.noteLinkError.hidden = false;
    return;
  }
  noteDraft.links = normalizeLinks([...noteDraft.links, { title, url }]);
  els.noteLinkTitle.value = "";
  els.noteLinkUrl.value = "";
  renderNoteLinksEditor();
});
els.noteLinksList.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const idx = target.getAttribute("data-remove-link");
  if (idx == null) return;
  noteDraft.links.splice(Number(idx), 1);
  renderNoteLinksEditor();
});

document.addEventListener("keydown", onKeydown);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && running) {
    remainingMs = getRemainingMs();
    if (remainingMs <= 0) completePhase();
    else render();
  }
  if (document.visibilityState === "visible" && currentUser) scheduleSync();
});
window.addEventListener("online", () => {
  if (currentUser) scheduleSync();
});

ensureLegacyStatsCaptured();
applyTheme();
els.ring.style.strokeDasharray = `${CIRCUMFERENCE}`;
resetPhaseTiming();
render(true);
registerServiceWorker();
renderAccount();

refreshCaches().catch(() => {});

onAuthChange(async (_event, session) => {
  await handleAuthUser(session?.user ?? null, { offerUpload: Boolean(session?.user) });
});

getUser()
  .then((user) => handleAuthUser(user, { offerUpload: Boolean(user) }))
  .catch(() => {
    currentUser = null;
    renderAccount();
  });

// Expose a tiny test hook for unit-style checks in Playwright.
window.__pomodoroTest = {
  pickNewer: (a, b) => (String(b.updatedAt) >= String(a.updatedAt) ? b : a),
  renderMarkdown,
  normalizeLinks,
  parseImportText,
  sessionToRemote,
  noteToRemote,
  probeRlsWhenSignedOut,
};
