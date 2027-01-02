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
  cachedExternalProviders,
  consumeAuthRedirectError,
  fetchExternalProviders,
  friendlyAuthError,
  getAuthRedirectType,
  getUser,
  isProviderDisabledError,
  oauthFlags,
  onAuthChange,
  requestPasswordReset,
  signInWithMagicLink,
  signInWithOAuth,
  signInWithPassword,
  signOut,
  signUpWithPassword,
  updatePassword,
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
import {
  APP_HASH,
  LANDING_HASH,
  PRIVACY_HASH,
  markVisited,
  resolveInitialView,
  setAppHash,
  setLandingHash,
} from "./routing.js";
import {
  destroyNotesEditor,
  getMarkdown,
  mountNotesEditor,
} from "./notes-editor.js";
import {
  SOUND_OPTIONS,
  VIBRATE_OPTIONS,
  isAlarmActive,
  notifyPhase,
  playTone,
  setAlarmStateListener,
  setAmbientTick,
  startPhaseAlarm,
  stopPhaseAlarm,
  unlockAudio,
  updateFaviconProgress,
  vibrate,
} from "./alerts.js";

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
  soundVolume: 0.7,
  focusSound: "chime",
  breakSound: "bell",
  soundRepeats: 3,
  loopUntilAck: false,
  ambientTick: false,
  vibrateEnabled: true,
  vibratePattern: "soft",
  notifications: false,
  animations: true,
  zenFullscreen: true,
};

const STORAGE_NOTES_OPEN = "pomodoro.notesOpen.v1";
const STORAGE_ZEN = "pomodoro.zen.v1";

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
  timerWrap: document.getElementById("timer-wrap") || document.querySelector(".timer-wrap"),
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
  settingAnimations: document.getElementById("setting-animations"),
  settingZenFullscreen: document.getElementById("setting-zen-fullscreen"),
  settingVolume: document.getElementById("setting-volume"),
  settingFocusSound: document.getElementById("setting-focus-sound"),
  settingBreakSound: document.getElementById("setting-break-sound"),
  settingSoundRepeats: document.getElementById("setting-sound-repeats"),
  settingLoopAlarm: document.getElementById("setting-loop-alarm"),
  settingAmbient: document.getElementById("setting-ambient"),
  settingVibrate: document.getElementById("setting-vibrate"),
  settingVibratePattern: document.getElementById("setting-vibrate-pattern"),
  previewFocusSound: document.getElementById("preview-focus-sound"),
  previewBreakSound: document.getElementById("preview-break-sound"),
  zenToggle: document.getElementById("zen-toggle"),
  zenExit: document.getElementById("zen-exit"),
  appLayout: document.getElementById("app-layout"),
  atmosphere: document.getElementById("atmosphere"),
  alarmBanner: document.getElementById("alarm-banner"),
  alarmTitle: document.getElementById("alarm-title"),
  alarmCopy: document.getElementById("alarm-copy"),
  alarmStop: document.getElementById("alarm-stop"),
  panelOverlay: document.getElementById("panel-overlay"),
  accountOpen: document.getElementById("account-open"),
  accountMenuBtn: document.getElementById("account-menu-btn"),
  accountMenu: document.getElementById("account-menu"),
  accountChipAvatar: document.getElementById("account-chip-avatar"),
  accountChipImg: document.getElementById("account-chip-img"),
  accountChipName: document.getElementById("account-chip-name"),
  accountChipSync: document.getElementById("account-chip-sync"),
  accountMenuInitials: document.getElementById("account-menu-initials"),
  accountMenuImg: document.getElementById("account-menu-img"),
  accountMenuName: document.getElementById("account-menu-name"),
  accountMenuEmail: document.getElementById("account-menu-email"),
  accountMenuSync: document.getElementById("account-menu-sync"),
  authModal: document.getElementById("auth-modal"),
  authSheet: document.getElementById("auth-sheet"),
  authClose: document.getElementById("auth-close"),
  authMainView: document.getElementById("auth-main-view"),
  authMagicView: document.getElementById("auth-magic-view"),
  authForgotView: document.getElementById("auth-forgot-view"),
  authRecoveryView: document.getElementById("auth-recovery-view"),
  authLead: document.getElementById("auth-lead"),
  authTabSignin: document.getElementById("auth-tab-signin"),
  authTabSignup: document.getElementById("auth-tab-signup"),
  authPasswordForm: document.getElementById("auth-password-form"),
  authEmail: document.getElementById("auth-email"),
  authPassword: document.getElementById("auth-password"),
  authPasswordToggle: document.getElementById("auth-password-toggle"),
  authForgot: document.getElementById("auth-forgot"),
  authSubmit: document.getElementById("auth-submit"),
  authStatus: document.getElementById("auth-status"),
  authMagicToggle: document.getElementById("auth-magic-toggle"),
  authMagicForm: document.getElementById("auth-magic-form"),
  authMagicEmail: document.getElementById("auth-magic-email"),
  authMagicBack: document.getElementById("auth-magic-back"),
  authMagicStatus: document.getElementById("auth-magic-status"),
  authForgotForm: document.getElementById("auth-forgot-form"),
  authForgotEmail: document.getElementById("auth-forgot-email"),
  authForgotBack: document.getElementById("auth-forgot-back"),
  authForgotStatus: document.getElementById("auth-forgot-status"),
  authRecoveryForm: document.getElementById("auth-recovery-form"),
  authNewPassword: document.getElementById("auth-new-password"),
  authNewPasswordToggle: document.getElementById("auth-new-password-toggle"),
  authRecoveryStatus: document.getElementById("auth-recovery-status"),
  oauthGithub: document.getElementById("oauth-github"),
  oauthGoogle: document.getElementById("oauth-google"),
  oauthApple: document.getElementById("oauth-apple"),
  toastHost: document.getElementById("toast-host"),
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
  noteToolbar: document.getElementById("note-toolbar"),
  noteEditorMount: document.getElementById("note-editor-mount"),
  noteRawToggle: document.getElementById("note-raw-toggle"),
  noteRawMarkdown: document.getElementById("note-raw-markdown"),
  noteSession: document.getElementById("note-session"),
  notePinned: document.getElementById("note-pinned"),
  noteLinksList: document.getElementById("note-links-list"),
  noteLinkTitle: document.getElementById("note-link-title"),
  noteLinkUrl: document.getElementById("note-link-url"),
  noteLinkAdd: document.getElementById("note-link-add"),
  noteLinkError: document.getElementById("note-link-error"),
  noteCancel: document.getElementById("note-cancel"),
  noteDelete: document.getElementById("note-delete"),
  notesList: document.getElementById("notes-list"),
  landing: document.getElementById("landing"),
  appShell: document.getElementById("app-shell"),
  landingStart: document.getElementById("landing-start"),
  landingEnter: document.getElementById("landing-enter"),
  landingLogin: document.getElementById("landing-login"),
  landingPrivacy: document.getElementById("landing-privacy"),
  privacyModal: document.getElementById("privacy-modal"),
  privacyClose: document.getElementById("privacy-close"),
  privacyDone: document.getElementById("privacy-done"),
  btnOpenLanding: document.getElementById("btn-open-landing"),
  btnOpenPrivacy: document.getElementById("btn-open-privacy"),
  btnHomeLink: document.getElementById("btn-home-link"),
  btnPrivacyLink: document.getElementById("btn-privacy-link"),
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
let authMode = "signin"; // signin | signup
let authFocusBefore = null;

/** @type {{ sessions: import('./db.js').SessionRecord[], notes: import('./db.js').NoteRecord[], settings: object | null, source: string } | null} */
let pendingImport = null;

/** @type {{ id: string | null, links: import('./db.js').NoteLink[] }} */
let noteDraft = { id: null, links: [] };
let notesOpenPreferred = localStorage.getItem(STORAGE_NOTES_OPEN) === "1";
let zenMode = false;
let reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");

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

function animationsEnabled() {
  return Boolean(settings.animations) && !reducedMotionMq.matches;
}

function updateDocumentTitle() {
  if (!els.appShell || els.appShell.hidden) return;
  const clock = formatTime(remainingMs);
  if (!running && remainingMs > 0 && remainingMs < durationMs) {
    document.title = `⏸ ${clock} · Pausado — Pomodoro`;
  } else if (running) {
    document.title = `⏱ ${clock} · ${PHASES[phase].label} — Pomodoro`;
  } else {
    document.title = `⏱ ${clock} · ${PHASES[phase].label} — Pomodoro`;
  }
}

function updateAtmosphere() {
  const progress = durationMs ? 1 - remainingMs / durationMs : 0;
  document.documentElement.dataset.phase = phase;
  document.documentElement.style.setProperty("--phase-progress", String(Math.max(0, Math.min(1, progress))));
  document.documentElement.classList.toggle("animations-off", !animationsEnabled());
  const color =
    phase === "focus" ? (theme === "light" ? "#c94a3a" : "#e85d4c") :
    phase === "longBreak" ? (theme === "light" ? "#2f8f6b" : "#3dba8b") :
    theme === "light" ? "#2f6f8f" : "#5eb0d6";
  updateFaviconProgress(progress, color, theme === "light" ? "rgba(27,34,41,0.15)" : "rgba(255,255,255,0.15)");
}

function render(announce = false) {
  const clock = formatTime(remainingMs);
  els.timeDisplay.textContent = clock;
  els.phaseLabel.textContent = PHASES[phase].label;
  els.phaseLabel.dataset.phase = phase;
  if (els.timerWrap) els.timerWrap.dataset.phase = phase;
  updateDocumentTitle();
  els.btnToggle.textContent = running ? "Pausar" : "Iniciar";
  updateRing();
  updateSessionMeta();
  updateStatsView();
  updateTaskField();
  updateAtmosphere();
  const minute = Math.floor(Math.max(0, remainingMs) / 60000);
  if (announce || minute !== lastAnnouncedMinute) {
    lastAnnouncedMinute = minute;
    els.timeAnnounce.textContent = `${PHASES[phase].label}: ${clock}`;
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
  setAmbientTick(Boolean(settings.ambientTick), settings.soundVolume);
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
  setAmbientTick(false);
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
  return unlockAudio();
}

function showAlarmBanner(finishedLabel) {
  if (!els.alarmBanner) return;
  els.alarmTitle.textContent = `${finishedLabel} concluído`;
  els.alarmCopy.textContent = "Toque em Parar alarme para silenciar.";
  els.alarmBanner.hidden = false;
}

function hideAlarmBanner() {
  if (els.alarmBanner) els.alarmBanner.hidden = true;
}

function acknowledgeAlarm() {
  stopPhaseAlarm();
  hideAlarmBanner();
}

function startEndAlert(finishedPhase) {
  if (!settings.sound && !(settings.vibrateEnabled && settings.vibratePattern !== "off")) {
    if (settings.notifications) {
      notifyPhase(`${PHASES[finishedPhase].label} concluído`, `Próximo: ${PHASES[phase].label}`, {
        enabled: true,
      });
    }
    return;
  }
  const soundId = finishedPhase === "focus" ? settings.focusSound : settings.breakSound;
  if (settings.sound) {
    startPhaseAlarm({
      soundId,
      volume: settings.soundVolume,
      repeats: settings.soundRepeats,
      loopUntilAck: settings.loopUntilAck,
      vibrate: settings.vibrateEnabled ? settings.vibratePattern : "off",
    });
    showAlarmBanner(PHASES[finishedPhase].label);
  } else if (settings.vibrateEnabled) {
    vibrate(settings.vibratePattern);
  }
  notifyPhase(`${PHASES[finishedPhase].label} concluído`, "Abra a aba e toque em Parar alarme se o som continuar.", {
    enabled: settings.notifications,
  });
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
  const finishedPhase = phase;
  const finished = PHASES[phase].label;
  await logPhase("concluida");
  if (phase === "focus") els.taskLabel.value = "";
  const upcoming = nextPhase();
  enterPhase(upcoming, { auto: true });
  startEndAlert(finishedPhase);
  if (settings.notifications) {
    notifyPhase(`${finished} concluído`, `Próximo: ${PHASES[upcoming].label}`, { enabled: true });
  }
}

async function skip() {
  pause();
  await logPhase("pulada");
  enterPhase(nextPhase(), { auto: settings.autoStart });
}

function populateSoundSelects() {
  const makeOptions = (selected) =>
    SOUND_OPTIONS.map(
      (opt) => `<option value="${opt.id}" ${opt.id === selected ? "selected" : ""}>${opt.label}</option>`
    ).join("");
  if (els.settingFocusSound) els.settingFocusSound.innerHTML = makeOptions(settings.focusSound);
  if (els.settingBreakSound) els.settingBreakSound.innerHTML = makeOptions(settings.breakSound);
  if (els.settingVibratePattern) {
    els.settingVibratePattern.innerHTML = VIBRATE_OPTIONS.map(
      (opt) => `<option value="${opt.id}" ${opt.id === settings.vibratePattern ? "selected" : ""}>${opt.label}</option>`
    ).join("");
  }
}

function fillSettingsForm() {
  els.settingFocus.value = String(settings.focus);
  els.settingShort.value = String(settings.shortBreak);
  els.settingLong.value = String(settings.longBreak);
  els.settingCycle.value = String(settings.sessionsUntilLong);
  els.settingAutostart.checked = settings.autoStart;
  els.settingSound.checked = settings.sound;
  els.settingNotify.checked = settings.notifications;
  if (els.settingAnimations) els.settingAnimations.checked = settings.animations;
  if (els.settingZenFullscreen) els.settingZenFullscreen.checked = settings.zenFullscreen;
  if (els.settingVolume) els.settingVolume.value = String(Math.round((settings.soundVolume ?? 0.7) * 100));
  if (els.settingSoundRepeats) els.settingSoundRepeats.value = String(settings.soundRepeats ?? 3);
  if (els.settingLoopAlarm) els.settingLoopAlarm.checked = Boolean(settings.loopUntilAck);
  if (els.settingAmbient) els.settingAmbient.checked = Boolean(settings.ambientTick);
  if (els.settingVibrate) els.settingVibrate.checked = Boolean(settings.vibrateEnabled);
  populateSoundSelects();
}

function anyPanelOpen() {
  const notesBlocking = !els.notesPanel.hidden && isMobileNotesDrawer();
  return (
    !els.settingsPanel.hidden ||
    !els.historyPanel.hidden ||
    !els.importModal.hidden ||
    !els.authModal.hidden ||
    notesBlocking ||
    !els.accountMenu.hidden ||
    !els.privacyModal.hidden ||
    (els.alarmBanner && !els.alarmBanner.hidden)
  );
}

function showLanding() {
  els.landing.hidden = false;
  els.appShell.hidden = true;
  document.title = "Pomodoro — Foque com calma";
  setLandingHash();
}

function isAuthCallbackHash() {
  const raw = (location.hash || "").replace(/^#/, "");
  return (
    raw.includes("type=recovery") ||
    raw.startsWith("access_token") ||
    raw.startsWith("error") ||
    raw.includes("refresh_token=")
  );
}

function showApp({ mark = false } = {}) {
  if (mark) markVisited();
  els.landing.hidden = true;
  els.appShell.hidden = false;
  // Never clobber OAuth / magic-link / recovery tokens in the hash.
  if (!isAuthCallbackHash()) setAppHash();
  render(true);
}

function openPrivacy() {
  els.privacyModal.hidden = false;
  els.panelOverlay.hidden = false;
  els.privacyClose.focus();
}

function shouldKeepOverlay() {
  return (
    !els.settingsPanel.hidden ||
    !els.historyPanel.hidden ||
    !els.importModal.hidden ||
    !els.authModal.hidden ||
    !els.privacyModal.hidden ||
    (!els.notesPanel.hidden && isMobileNotesDrawer())
  );
}

function syncOverlay() {
  els.panelOverlay.hidden = !shouldKeepOverlay();
}

function closePrivacy() {
  els.privacyModal.hidden = true;
  syncOverlay();
}

function closeAllPanels() {
  els.settingsPanel.hidden = true;
  els.historyPanel.hidden = true;
  els.importModal.hidden = true;
  els.privacyModal.hidden = true;
  els.panelOverlay.hidden = true;
  if (!els.notesPanel.hidden && isMobileNotesDrawer()) {
    applyNotesOpen(false);
  }
  closeAccountMenu();
  // Avoid recursion: openAuthModal calls closeAllPanels.
  if (!els.authModal.hidden) {
    els.authModal.hidden = true;
    els.accountOpen.setAttribute("aria-expanded", "false");
  }
  els.settingsOpen.setAttribute("aria-expanded", "false");
  els.historyOpen.setAttribute("aria-expanded", "false");
  els.notesOpen.setAttribute("aria-expanded", String(!els.notesPanel.hidden));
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
  syncOverlay();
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
    soundVolume: clampInt(els.settingVolume?.value ?? 70, 0, 100, 70) / 100,
    focusSound: els.settingFocusSound?.value || settings.focusSound,
    breakSound: els.settingBreakSound?.value || settings.breakSound,
    soundRepeats: clampInt(els.settingSoundRepeats?.value ?? 3, 1, 20, 3),
    loopUntilAck: Boolean(els.settingLoopAlarm?.checked),
    ambientTick: Boolean(els.settingAmbient?.checked),
    vibrateEnabled: Boolean(els.settingVibrate?.checked),
    vibratePattern: els.settingVibratePattern?.value || settings.vibratePattern,
    notifications: els.settingNotify.checked,
    animations: els.settingAnimations ? els.settingAnimations.checked : true,
    zenFullscreen: els.settingZenFullscreen ? els.settingZenFullscreen.checked : true,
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
  settings = { ...DEFAULT_SETTINGS, ...next };
  saveSettings();
  setAmbientTick(settings.ambientTick && running, settings.soundVolume);
  updateAtmosphere();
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
  if (els.historyPanel.hidden && els.settingsPanel.hidden && els.authModal.hidden && els.notesPanel.hidden) {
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
    ...raw,
    focus: clampInt(raw.focus, 1, 120, settings.focus),
    shortBreak: clampInt(raw.shortBreak, 1, 60, settings.shortBreak),
    longBreak: clampInt(raw.longBreak, 1, 90, settings.longBreak),
    sessionsUntilLong: clampInt(raw.sessionsUntilLong, 1, 12, settings.sessionsUntilLong),
    autoStart: Boolean(raw.autoStart),
    sound: raw.sound !== false,
    soundVolume: Math.max(0, Math.min(1, Number(raw.soundVolume ?? settings.soundVolume) || 0.7)),
    focusSound: SOUND_OPTIONS.some((o) => o.id === raw.focusSound) ? raw.focusSound : settings.focusSound,
    breakSound: SOUND_OPTIONS.some((o) => o.id === raw.breakSound) ? raw.breakSound : settings.breakSound,
    soundRepeats: clampInt(raw.soundRepeats, 1, 20, settings.soundRepeats),
    loopUntilAck: Boolean(raw.loopUntilAck),
    ambientTick: Boolean(raw.ambientTick),
    vibrateEnabled: raw.vibrateEnabled !== false,
    vibratePattern: VIBRATE_OPTIONS.some((o) => o.id === raw.vibratePattern)
      ? raw.vibratePattern
      : settings.vibratePattern,
    notifications: Boolean(raw.notifications),
    animations: raw.animations !== false,
    zenFullscreen: raw.zenFullscreen !== false,
  };
  saveSettings();
  updateAtmosphere();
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

function showToast(message, { tone = "info" } = {}) {
  if (!els.toastHost || !message) return;
  const el = document.createElement("div");
  el.className = `toast toast-${tone}`;
  el.textContent = message;
  els.toastHost.appendChild(el);
  requestAnimationFrame(() => el.classList.add("is-in"));
  setTimeout(() => {
    el.classList.remove("is-in");
    el.classList.add("is-out");
    setTimeout(() => el.remove(), 280);
  }, 4200);
}

function setStatus(el, message, { tone = "info" } = {}) {
  if (!el) return;
  if (!message) {
    el.hidden = true;
    el.textContent = "";
    el.dataset.tone = "";
    return;
  }
  el.hidden = false;
  el.textContent = message;
  el.dataset.tone = tone;
}

function syncLabel() {
  if (!navigator.onLine) return { short: "offline", long: "Offline — mudanças ficam neste aparelho" };
  if (syncing) return { short: "sincronizando", long: "Sincronizando com a nuvem…" };
  const sync = loadSyncState();
  if (sync.lastError) return { short: "erro", long: `Falha na sync: ${sync.lastError}` };
  if (sync.lastSyncAt) {
    return {
      short: "sincronizado",
      long: `Sincronizado · ${new Date(sync.lastSyncAt).toLocaleString("pt-BR")}`,
    };
  }
  return { short: "conectado", long: "Conectado — ainda não sincronizado" };
}

function applyAvatar(imgEl, initialsEl, display) {
  if (display.avatar) {
    imgEl.src = display.avatar;
    imgEl.hidden = false;
    initialsEl.hidden = true;
  } else {
    imgEl.hidden = true;
    initialsEl.hidden = false;
    initialsEl.textContent = display.initials || "?";
  }
}

function setProviderButtonState(btn, provider, enabledMap) {
  if (!btn) return;
  const flags = oauthFlags();
  if (!flags[provider]) {
    btn.hidden = true;
    return;
  }
  btn.hidden = false;
  // null map = unknown yet — keep optimistic enabled look without marking Em breve.
  if (!enabledMap) return;
  const enabled = Boolean(enabledMap[provider]);
  const soon = btn.querySelector(".provider-soon");
  if (!enabled) {
    btn.classList.add("is-disabled");
    btn.setAttribute("aria-disabled", "true");
    btn.title = "Em breve";
    if (soon) soon.hidden = false;
  } else {
    btn.classList.remove("is-disabled");
    btn.removeAttribute("aria-disabled");
    btn.title = "";
    if (soon) soon.hidden = true;
  }
}

function renderOAuthButtons(enabledMap = cachedExternalProviders()) {
  setProviderButtonState(els.oauthGoogle, "google", enabledMap);
  setProviderButtonState(els.oauthApple, "apple", enabledMap);
  setProviderButtonState(els.oauthGithub, "github", enabledMap);
}

async function refreshOAuthButtons({ force = false } = {}) {
  try {
    const map = await fetchExternalProviders({ force });
    renderOAuthButtons(map);
    return map;
  } catch {
    // Offline / settings failure: keep buttons visible but do not assume enabled.
    renderOAuthButtons(cachedExternalProviders() || { google: false, apple: false, github: false });
    return null;
  }
}

function renderAccount() {
  renderOAuthButtons(cachedExternalProviders());

  if (!currentUser) {
    els.accountOpen.hidden = false;
    els.accountMenuBtn.hidden = true;
    closeAccountMenu();
    els.syncStatus.textContent = "";
    return;
  }

  const display = userDisplay(currentUser);
  const sync = syncLabel();
  els.accountOpen.hidden = true;
  els.accountMenuBtn.hidden = false;
  els.accountChipName.textContent = display.name || display.email || "Conta";
  els.accountChipSync.textContent = sync.short;
  els.accountChipSync.dataset.state = sync.short;
  applyAvatar(els.accountChipImg, els.accountChipAvatar, display);

  els.accountMenuName.textContent = display.name || "Usuário";
  els.accountMenuEmail.textContent = display.email || "";
  els.accountMenuSync.textContent = sync.long;
  els.accountMenuSync.dataset.state = sync.short;
  applyAvatar(els.accountMenuImg, els.accountMenuInitials, display);

  els.syncStatus.textContent = syncing ? "Sincronizando…" : "";
}

function showAuthView(view) {
  els.authMainView.hidden = view !== "main";
  els.authMagicView.hidden = view !== "magic";
  els.authForgotView.hidden = view !== "forgot";
  els.authRecoveryView.hidden = view !== "recovery";
  if (view === "main") {
    els.authLead.textContent =
      "Entre para sincronizar sessões e notas entre dispositivos. Sem conta, tudo continua funcionando só neste aparelho.";
  } else if (view === "recovery") {
    els.authLead.textContent = "Defina uma nova senha para continuar.";
  }
}

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === "signup";
  els.authTabSignin.classList.toggle("is-active", !signup);
  els.authTabSignup.classList.toggle("is-active", signup);
  els.authTabSignin.setAttribute("aria-selected", String(!signup));
  els.authTabSignup.setAttribute("aria-selected", String(signup));
  els.authSubmit.textContent = signup ? "Criar conta" : "Entrar";
  els.authPassword.autocomplete = signup ? "new-password" : "current-password";
  els.authForgot.hidden = signup;
  setStatus(els.authStatus, "");
}

function getFocusable(container) {
  return [...container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
    (el) => !el.hasAttribute("disabled") && !el.hidden && el.offsetParent !== null
  );
}

function openAuthModal({ view = "main", mode = "signin" } = {}) {
  closeAccountMenu();
  closeAllPanels();
  authFocusBefore = document.activeElement;
  showAuthView(view);
  setAuthMode(mode);
  setStatus(els.authStatus, "");
  setStatus(els.authMagicStatus, "");
  setStatus(els.authForgotStatus, "");
  setStatus(els.authRecoveryStatus, "");
  els.authModal.hidden = false;
  els.panelOverlay.hidden = false;
  els.accountOpen.setAttribute("aria-expanded", "true");
  renderOAuthButtons(cachedExternalProviders());
  refreshOAuthButtons({ force: true }).catch(() => {});
  const focusTarget =
    view === "recovery"
      ? els.authNewPassword
      : view === "magic"
        ? els.authMagicEmail
        : view === "forgot"
          ? els.authForgotEmail
          : els.authEmail;
  focusTarget?.focus();
}

function closeAuthModal({ restoreFocus = true } = {}) {
  if (els.authModal.hidden) return;
  els.authModal.hidden = true;
  els.accountOpen.setAttribute("aria-expanded", "false");
  syncOverlay();
  if (restoreFocus) {
    (authFocusBefore || els.accountOpen).focus?.();
  }
  authFocusBefore = null;
}

function openAccountMenu() {
  if (!currentUser) return;
  els.accountMenu.hidden = false;
  els.accountMenuBtn.setAttribute("aria-expanded", "true");
  els.btnSyncNow.focus();
}

function closeAccountMenu() {
  els.accountMenu.hidden = true;
  els.accountMenuBtn.setAttribute("aria-expanded", "false");
}

function togglePassword(input, button) {
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  button.textContent = show ? "Ocultar" : "Mostrar";
  button.setAttribute("aria-label", show ? "Ocultar senha" : "Mostrar senha");
}

async function handleOAuthClick(provider) {
  const btn =
    provider === "google" ? els.oauthGoogle : provider === "apple" ? els.oauthApple : els.oauthGithub;
  if (btn?.classList.contains("is-disabled")) {
    const message = friendlyAuthError(new Error("provider is not enabled"), { provider });
    showToast(message, { tone: "warn" });
    return;
  }
  try {
    btn && (btn.disabled = true);
    await signInWithOAuth(provider);
  } catch (err) {
    const message = friendlyAuthError(err, { provider });
    if (isProviderDisabledError(err) || err?.code === "SETTINGS_UNAVAILABLE") {
      showToast(message, { tone: "warn" });
      refreshOAuthButtons({ force: true });
    } else {
      setStatus(els.authStatus, message, { tone: "error" });
      showToast(message, { tone: "error" });
    }
  } finally {
    btn && (btn.disabled = false);
  }
}

async function handleAuthUser(user, { offerUpload = false } = {}) {
  currentUser = user;
  renderAccount();
  if (!user) return;
  markVisited();
  const view = resolveInitialView({ signedIn: true });
  // Explicit #landing wins; otherwise signed-in users land in the app.
  if (view !== "landing" && (els.appShell?.hidden || view === "app" || view === "auth" || view === "privacy")) {
    if (view === "privacy") {
      showApp({ mark: true });
      openPrivacy();
    } else {
      showApp({ mark: true });
    }
  }
  closeAuthModal({ restoreFocus: false });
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
    showToast(`Falha na sync: ${result.error}`, { tone: "error" });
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

function maybeOpenRecoveryFromRedirect() {
  const type = getAuthRedirectType();
  if (type === "recovery") {
    openAuthModal({ view: "recovery" });
  }
}

/* -------------------- Notes -------------------- */

function isMobileNotesDrawer() {
  return window.matchMedia("(max-width: 900px)").matches;
}

function persistNotesOpen(open) {
  notesOpenPreferred = open;
  try {
    localStorage.setItem(STORAGE_NOTES_OPEN, open ? "1" : "0");
  } catch {
    /* ignore */
  }
}

function applyNotesOpen(open, { focusClose = false } = {}) {
  els.notesPanel.hidden = !open;
  els.notesOpen.setAttribute("aria-expanded", String(open));
  els.appLayout?.classList.toggle("notes-open", open);
  document.body.classList.toggle("notes-drawer-open", open && isMobileNotesDrawer());
  if (open && isMobileNotesDrawer()) {
    els.notesPanel.setAttribute("role", "dialog");
    els.notesPanel.setAttribute("aria-modal", "true");
  } else {
    els.notesPanel.setAttribute("role", "complementary");
    els.notesPanel.removeAttribute("aria-modal");
  }
  syncOverlay();
  persistNotesOpen(open);
  if (!open) hideNoteEditor();
  if (focusClose && !open) els.notesOpen.focus();
}

async function openNotes() {
  await refreshCaches();
  if (!els.noteEditor || els.noteEditor.hidden) hideNoteEditor();
  renderNotesList();
  applyNotesOpen(true);
}

function closeNotes() {
  applyNotesOpen(false, { focusClose: true });
}

async function toggleNotes() {
  if (els.notesPanel.hidden) await openNotes();
  else closeNotes();
}

function hideNoteEditor() {
  destroyNotesEditor();
  if (els.noteRawMarkdown) {
    els.noteRawMarkdown.value = "";
    els.noteRawMarkdown.hidden = true;
  }
  if (els.noteEditorMount) els.noteEditorMount.hidden = false;
  if (els.noteRawToggle) {
    els.noteRawToggle.setAttribute("aria-pressed", "false");
    els.noteRawToggle.textContent = "Markdown";
  }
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

async function startNoteEditor(note = {}) {
  noteDraft = {
    id: note.id || null,
    links: normalizeLinks(note.links || []),
  };
  els.noteEditor.hidden = false;
  els.noteTitle.value = note.title || "";
  els.notePinned.checked = Boolean(note.pinned);
  fillNoteSessionOptions(note.sessionId || lastLoggedSessionId || "");
  if (note.sessionId) els.noteSession.value = note.sessionId;
  else if (!note.id && lastLoggedSessionId) els.noteSession.value = lastLoggedSessionId;
  els.noteDelete.hidden = !note.id;
  renderNoteLinksEditor();
  els.noteRawMarkdown.hidden = true;
  els.noteEditorMount.hidden = false;
  els.noteRawToggle.setAttribute("aria-pressed", "false");
  els.noteRawToggle.textContent = "Markdown";
  try {
    await mountNotesEditor({
      element: els.noteEditorMount,
      toolbar: els.noteToolbar,
      rawToggle: els.noteRawToggle,
      rawArea: els.noteRawMarkdown,
      initialMarkdown: note.body || "",
    });
  } catch (err) {
    console.error(err);
    showToast("Não foi possível carregar o editor. Tentando modo texto…", { tone: "error" });
    els.noteRawMarkdown.value = note.body || "";
    els.noteRawMarkdown.hidden = false;
    els.noteEditorMount.hidden = true;
  }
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
    body: getMarkdown() || els.noteRawMarkdown.value || "",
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

function enterZen() {
  zenMode = true;
  document.body.classList.add("zen-mode");
  els.zenToggle?.setAttribute("aria-pressed", "true");
  if (els.zenExit) els.zenExit.hidden = false;
  if (settings.zenFullscreen && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}

function exitZen() {
  zenMode = false;
  document.body.classList.remove("zen-mode");
  els.zenToggle?.setAttribute("aria-pressed", "false");
  if (els.zenExit) els.zenExit.hidden = true;
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

function toggleZen() {
  if (zenMode) exitZen();
  else enterZen();
}

function onKeydown(event) {
  if (event.key === "Escape") {
    if (isAlarmActive()) {
      event.preventDefault();
      acknowledgeAlarm();
      return;
    }
    if (zenMode) {
      event.preventDefault();
      exitZen();
      return;
    }
    if (!els.accountMenu.hidden) {
      event.preventDefault();
      closeAccountMenu();
      els.accountMenuBtn.focus();
      return;
    }
    if (!els.authModal.hidden) {
      event.preventDefault();
      closeAuthModal();
      return;
    }
    if (!els.privacyModal.hidden) {
      event.preventDefault();
      closePrivacy();
      return;
    }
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

  if (!els.authModal.hidden && event.key === "Tab") {
    const focusables = getFocusable(els.authSheet);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
    return;
  }

  if (isTypingTarget(event.target)) return;
  if (anyPanelOpen() && !(zenMode && (event.key === "z" || event.key === "Z" || event.code === "Space"))) return;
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
  } else if (event.key === "n" || event.key === "N") {
    event.preventDefault();
    toggleNotes();
  } else if (event.key === "z" || event.key === "Z") {
    event.preventDefault();
    toggleZen();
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
els.accountOpen.addEventListener("click", () => openAuthModal());
els.accountMenuBtn.addEventListener("click", () => {
  if (els.accountMenu.hidden) openAccountMenu();
  else closeAccountMenu();
});
els.authClose.addEventListener("click", () => closeAuthModal());
els.notesOpen.addEventListener("click", () => toggleNotes());
els.notesClose.addEventListener("click", closeNotes);
els.zenToggle?.addEventListener("click", () => toggleZen());
els.zenExit?.addEventListener("click", () => exitZen());
els.alarmStop?.addEventListener("click", () => acknowledgeAlarm());
els.previewFocusSound?.addEventListener("click", () => {
  unlockAudio();
  playTone(els.settingFocusSound.value || "chime", clampInt(els.settingVolume.value, 0, 100, 70) / 100);
});
els.previewBreakSound?.addEventListener("click", () => {
  unlockAudio();
  playTone(els.settingBreakSound.value || "bell", clampInt(els.settingVolume.value, 0, 100, 70) / 100);
});
els.timerWrap?.addEventListener("click", (event) => {
  if (event.target.closest("button")) return;
  unlockAudio();
  toggle();
});
els.panelOverlay.addEventListener("click", () => {
  if (!els.authModal.hidden) closeAuthModal();
  else if (!els.privacyModal.hidden) closePrivacy();
  else if (!els.importModal.hidden) closeImportModal();
  else if (!els.settingsPanel.hidden) closeSettings();
  else if (!els.notesPanel.hidden) closeNotes();
  else if (!els.historyPanel.hidden) closeHistory();
});
document.addEventListener("click", (event) => {
  if (els.accountMenu.hidden) return;
  const target = event.target;
  if (!(target instanceof Node)) return;
  if (els.accountMenu.contains(target) || els.accountMenuBtn.contains(target)) return;
  closeAccountMenu();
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

els.authTabSignin.addEventListener("click", () => setAuthMode("signin"));
els.authTabSignup.addEventListener("click", () => setAuthMode("signup"));
els.authPasswordToggle.addEventListener("click", () => togglePassword(els.authPassword, els.authPasswordToggle));
els.authNewPasswordToggle.addEventListener("click", () =>
  togglePassword(els.authNewPassword, els.authNewPasswordToggle)
);
els.authForgot.addEventListener("click", () => {
  els.authForgotEmail.value = els.authEmail.value;
  showAuthView("forgot");
  els.authForgotEmail.focus();
});
els.authForgotBack.addEventListener("click", () => {
  showAuthView("main");
  els.authEmail.focus();
});
els.authMagicToggle.addEventListener("click", () => {
  els.authMagicEmail.value = els.authEmail.value;
  showAuthView("magic");
  els.authMagicEmail.focus();
});
els.authMagicBack.addEventListener("click", () => {
  showAuthView("main");
  els.authEmail.focus();
});

els.authPasswordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStatus(els.authStatus, "");
  const email = els.authEmail.value;
  const password = els.authPassword.value;
  try {
    if (authMode === "signup") {
      const data = await signUpWithPassword(email, password);
      if (data?.user && !data.session) {
        setStatus(
          els.authStatus,
          "Conta criada! Confirme seu e-mail pelo link que enviamos e depois entre.",
          { tone: "success" }
        );
        showToast("Enviamos um e-mail de confirmação.", { tone: "success" });
        setAuthMode("signin");
        return;
      }
      showToast("Conta criada. Bem-vindo!", { tone: "success" });
    } else {
      await signInWithPassword(email, password);
      showToast("Login realizado.", { tone: "success" });
    }
  } catch (err) {
    const message = friendlyAuthError(err);
    setStatus(els.authStatus, message, { tone: "error" });
  }
});

els.authMagicForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStatus(els.authMagicStatus, "");
  try {
    await signInWithMagicLink(els.authMagicEmail.value);
    setStatus(els.authMagicStatus, "Link enviado. Confira sua caixa de entrada.", { tone: "success" });
    showToast("Link mágico enviado por e-mail.", { tone: "success" });
  } catch (err) {
    setStatus(els.authMagicStatus, friendlyAuthError(err), { tone: "error" });
  }
});

els.authForgotForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStatus(els.authForgotStatus, "");
  try {
    await requestPasswordReset(els.authForgotEmail.value);
    setStatus(
      els.authForgotStatus,
      "Se o e-mail existir, enviaremos um link para redefinir a senha.",
      { tone: "success" }
    );
    showToast("Link de recuperação enviado.", { tone: "success" });
  } catch (err) {
    setStatus(els.authForgotStatus, friendlyAuthError(err), { tone: "error" });
  }
});

els.authRecoveryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStatus(els.authRecoveryStatus, "");
  try {
    await updatePassword(els.authNewPassword.value);
    setStatus(els.authRecoveryStatus, "Senha atualizada. Você já pode usar o app.", { tone: "success" });
    showToast("Senha redefinida com sucesso.", { tone: "success" });
    setTimeout(() => closeAuthModal(), 900);
  } catch (err) {
    setStatus(els.authRecoveryStatus, friendlyAuthError(err), { tone: "error" });
  }
});

els.oauthGoogle.addEventListener("click", () => handleOAuthClick("google"));
els.oauthApple.addEventListener("click", () => handleOAuthClick("apple"));
els.oauthGithub.addEventListener("click", () => handleOAuthClick("github"));

els.btnSignOut.addEventListener("click", async () => {
  closeAccountMenu();
  await signOut();
  currentUser = null;
  renderAccount();
  showToast("Você saiu da conta.", { tone: "info" });
});
els.btnSyncNow.addEventListener("click", () => {
  closeAccountMenu();
  doSync();
});
els.btnUploadLocal.addEventListener("click", async () => {
  closeAccountMenu();
  try {
    const result = await uploadAllLocal({ settings: { ...settings, _updatedAt: settingsUpdatedAt } });
    showToast(`Enviado: ${result.sessions} sessões, ${result.notes} notas.`, { tone: "success" });
    renderAccount();
  } catch (err) {
    showToast(friendlyAuthError(err), { tone: "error" });
  }
});

els.noteNew.addEventListener("click", () => startNoteEditor({ sessionId: lastLoggedSessionId }));
els.noteCancel.addEventListener("click", hideNoteEditor);
els.noteEditor.addEventListener("submit", (event) => saveNote(event));
els.noteDelete.addEventListener("click", () => deleteCurrentNote());
els.notesSearch.addEventListener("input", renderNotesList);

els.landingStart?.addEventListener("click", () => showApp({ mark: true }));
els.landingEnter?.addEventListener("click", () => {
  showApp({ mark: true });
  openAuthModal({ view: "signin" });
});
els.landingLogin?.addEventListener("click", () => {
  showApp({ mark: true });
  openAuthModal({ view: "signin" });
});
els.landingPrivacy?.addEventListener("click", openPrivacy);
els.privacyClose?.addEventListener("click", closePrivacy);
els.privacyDone?.addEventListener("click", closePrivacy);
els.btnOpenLanding?.addEventListener("click", () => {
  closeAccountMenu();
  closeAllPanels();
  showLanding();
});
els.btnOpenPrivacy?.addEventListener("click", () => {
  closeAccountMenu();
  openPrivacy();
});
els.btnHomeLink?.addEventListener("click", () => {
  closeAllPanels();
  showLanding();
});
els.btnPrivacyLink?.addEventListener("click", () => openPrivacy());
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
  if (document.visibilityState === "visible" && isAlarmActive()) {
    els.alarmBanner.hidden = false;
  }
  if (document.visibilityState === "hidden") {
    // rAF throttles in background; keep end accurate via timestamp on return
    setAmbientTick(false);
  } else if (running && settings.ambientTick) {
    setAmbientTick(true, settings.soundVolume);
  }
  if (document.visibilityState === "visible" && currentUser) scheduleSync();
});

ensureLegacyStatsCaptured();
applyTheme();
els.ring.style.strokeDasharray = `${CIRCUMFERENCE}`;
resetPhaseTiming();
registerServiceWorker();
renderAccount();
refreshOAuthButtons({ force: true });
{
  const redirectError = consumeAuthRedirectError();
  if (redirectError) {
    showApp({ mark: true });
    openAuthModal({ view: "main" });
    showToast(redirectError, { tone: "warn" });
    setStatus(els.authStatus, redirectError, { tone: "error" });
  }
}
populateSoundSelects();
setAlarmStateListener((active) => {
  if (!active) hideAlarmBanner();
});
document.addEventListener(
  "pointerdown",
  () => {
    unlockAudio();
  },
  { once: true, passive: true }
);
if (notesOpenPreferred && !isMobileNotesDrawer()) {
  openNotes().catch(() => {});
}


const bootView = resolveInitialView({ signedIn: false });
if (bootView === "landing") {
  showLanding();
} else if (bootView === "privacy") {
  showApp();
  openPrivacy();
} else {
  showApp();
}
maybeOpenRecoveryFromRedirect();
refreshCaches().catch(() => {});

onAuthChange(async (event, session) => {
  if (event === "PASSWORD_RECOVERY") {
    showApp({ mark: true });
    openAuthModal({ view: "recovery" });
  }
  await handleAuthUser(session?.user ?? null, { offerUpload: Boolean(session?.user) });
});

getUser()
  .then((user) => {
    if (user) {
      const view = resolveInitialView({ signedIn: true });
      if (view === "landing") showLanding();
      else if (view !== "privacy") showApp({ mark: true });
    }
    return handleAuthUser(user, { offerUpload: Boolean(user) });
  })
  .catch(() => {
    currentUser = null;
    renderAccount();
  });

window.addEventListener("hashchange", () => {
  const redirectError = consumeAuthRedirectError();
  if (redirectError) {
    showApp({ mark: true });
    openAuthModal({ view: "main" });
    showToast(redirectError, { tone: "warn" });
    setStatus(els.authStatus, redirectError, { tone: "error" });
    return;
  }
  const view = resolveInitialView({ signedIn: Boolean(currentUser) });
  if (view === "landing") showLanding();
  else if (view === "privacy") {
    if (els.appShell.hidden) showApp();
    openPrivacy();
  } else if (view === "app") {
    showApp();
  }
});

window.addEventListener("offline", () => renderAccount());
window.addEventListener("online", () => {
  renderAccount();
  refreshOAuthButtons({ force: true });
  if (currentUser) scheduleSync();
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
  friendlyAuthError,
  openAuthModal,
  resolveInitialView,
  markVisited,
  getMarkdown,
  showApp,
  showLanding,
  fetchExternalProviders,
  consumeAuthRedirectError,
};
