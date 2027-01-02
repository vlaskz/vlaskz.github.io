import {
  ACTIVE_TIMER_ID_KEY,
  TIMER_COLORS,
  TIMER_ICONS,
  clearNotes,
  clearSessions,
  createDefaultTimerRecord,
  createId,
  dedupeTimersByName,
  deleteDocument,
  deleteNote,
  deleteScheduled,
  deleteSession,
  getAllDocuments,
  getAllNotes,
  getAllSessions,
  getAllScheduled,
  getAllStudyCycles,
  getAllStudyReviews,
  getAllStudyTopics,
  getAllTimers,
  getDocument,
  getNote,
  getScheduledSession,
  getTimer,
  normalizeTimerNameKey,
  nowIso,
  partitionDuplicateTimers,
  pickDueScheduled,
  pickNextScheduled,
  putDocument,
  putNote,
  putNotes,
  putScheduled,
  putScheduledSessions,
  putSession,
  putSessions,
  putStudyCycle,
  putStudyReview,
  putStudyReviews,
  putStudyTopic,
  putTimer,
  putTimers,
  putDocuments,
  replaceDocuments,
  replaceNotes,
  replaceScheduled,
  replaceSessions,
  replaceTimers,
  timerToSettingsMinutes,
} from "./db.js";
import {
  buildExportPayload,
  downloadBlob,
  notesToCsv,
  parseImportText,
  sessionsToCsv,
  timersToCsv,
} from "./session-io.js";
import {
  SESSION_PRESETS,
  defaultSessionPlan,
  loadRecentPlans,
  loadSessionPlan,
  normalizeSessionPlan,
  planPhaseMinutes,
  rememberRecentPlan,
  saveSessionPlan,
} from "./session-plan.js";
import {
  currentStreak,
  focusMinutesInRange,
  formatHoursMinutes,
  lastCompletedFocus,
  lastStudiedAt,
  libraryForTimer,
  localDayKey,
  oneLinePreview,
  readIdleHooks,
  sequencePreview,
  subjectWeekMinutes,
} from "./foco-idle.js";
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
import { latexShortcutLabel, loadKatex } from "./katex-runtime.js";
import { filterNotes, groupNotesByTimer } from "./notes-query.js";
import { notesToPrintHtml, openPrintHtml } from "./notes-export.js";
import { ensureBlockAnchor } from "./obsidian-parse.js";
import {
  buildBacklinkIndex,
  listBacklinksFor,
  suggestWikiTargets,
} from "./wiki-resolve.js";
import { renderMarkdownWithWiki } from "./wiki-render.js";
import {
  exportObsidianZip,
  importObsidianZip,
  readMarkdownFile,
} from "./documents-vault.js";
import {
  THEME_PRESETS,
  applyAccentVars,
  contrastRatio,
  ensureAaBackground,
  loadThemeColors,
  meetsAa,
  normalizeThemeColors,
  saveThemeColors,
} from "./theme-colors.js";
import {
  buildOdtBlob,
  buildWorkbookBlob,
  exportNotesDocumentsPdf,
  scheduledToCsv,
} from "./export-formats.js";
import {
  applyDomI18n,
  assertLocaleParity,
  formatDateTime,
  formatLocaleTime,
  getLocale,
  listLocales,
  loadLocale,
  phaseKey,
  saveLocale,
  setLocale,
  t,
} from "./i18n.js";
import {
  loadSyncState,
  markUploadOffered,
  noteToRemote,
  probeRlsWhenSignedOut,
  runSync,
  sessionToRemote,
  timerToRemote,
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
  getEditorLinkHref,
  getEditorSelectedText,
  getEditorTextBeforeCursor,
  getMarkdown,
  getNotesEditor,
  insertEditorText,
  mountNotesEditor,
  pasteIntoNotesEditor,
  replaceTextBeforeCursor,
  runNotesEditorCommand,
  setMarkdown,
  setEditorLinkFromPrompt,
  setNotesEditorEditable,
  transformSelectionToLatex,
} from "./notes-editor.js";
import {
  attachContextOpeners,
  closeContextMenu,
  consumeContextClick,
  ctxMenuTriggerButton,
  isContextMenuOpen,
  openContextMenu,
} from "./context-menu.js";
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
import {
  addDays,
  blockStyleForDay,
  formatAgendaDayHead,
  formatAgendaHeading,
  formatDurationShort,
  hourLabel,
  nowLineTop,
  rangeForView,
  sessionsToBlocks,
  shiftAnchor,
  slotTimeFromPointer,
  SMART_HOUR_END,
  SMART_HOUR_START,
  startOfDay,
  summarizeBySubject,
  visibleHourRange,
  weekdayLabels,
} from "./agenda.js";
import {
  clearGcalToken,
  connectGoogleCalendar,
  disconnectGoogleCalendar,
  ensureGcalAccessToken,
  friendlyGcalError,
  getGcalAccountEmail,
  getGcalTokenState,
  getStoredGcalToken,
  isGcalLayerEnabled,
  listGoogleCalendars,
  listGoogleEvents,
  loadCachedCalendars,
  loadSelectedCalendarIds,
  refreshGcalTokenFromSession,
  saveSelectedCalendarIds,
  setGcalAccountEmail,
  setGcalLayerEnabled,
  setGcalTokenState,
  syncGcalConnectionStatus,
} from "./gcal.js";
import { uiAlert, uiConfirm, uiPrompt } from "./ui-dialog.js";
import { createEditalPanel } from "./edital-panel.js";
import { loadActiveTopicId, saveActiveTopicId } from "./edital.js";
import {
  creditCycle,
  cycleNow,
  selectCycleItem,
  skipCycle,
} from "./ciclo.js";
import {
  dayKey,
  dueReviews,
  gradeReview,
  isOverdue,
  loadIntervals,
  loadReminderEnabled,
  saveIntervals,
  saveReminderEnabled,
  scheduleInitialReviews,
} from "./revisoes.js";
import { bindDadosPanel } from "./dados-panel.js";
import { APP_BUILD } from "./build-id.js";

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
  latex: true,
};

const STORAGE_NOTES_OPEN = "pomodoro.notesOpen.v1";
const STORAGE_NOTES_TIMER_FILTER = "pomodoro.notesTimerFilter.v1";
const STORAGE_ZEN = "pomodoro.zen.v1";
const STORAGE_EDITOR_FOCUS = "pomodoro.editorFocus.v1";
const STORAGE_LISTS_DRAWER = "pomodoro.listsDrawer.v1";
const STORAGE_META_DRAWER = "pomodoro.metaDrawer.v1";

const PHASES = {
  focus: { type: "foco" },
  shortBreak: { type: "pausa_curta" },
  longBreak: { type: "pausa_longa" },
};

function phaseLabel(p = phase) {
  return t(phaseKey(p));
}

function statusLabel(status) {
  const map = {
    concluida: "status.concluida",
    pulada: "status.pulada",
    interrompida: "status.interrompida",
  };
  return map[status] ? t(map[status]) : status;
}

function typeLabel(type) {
  const map = {
    foco: "type.foco",
    pausa_curta: "type.short",
    pausa_longa: "type.long",
  };
  return map[type] ? t(map[type]) : type;
}

const els = {
  phaseLabel: document.getElementById("phase-label"),
  timeDisplay: document.getElementById("time-display"),
  timeAnnounce: document.getElementById("time-announce"),
  ring: document.getElementById("ring-progress"),
  timerWrap: document.getElementById("timer-wrap") || document.querySelector(".timer-wrap"),
  taskField: document.getElementById("task-field"),
  taskLabel: document.getElementById("task-label"),
  btnToggle: document.getElementById("btn-toggle"),
  btnPause: document.getElementById("btn-pause"),
  btnReset: document.getElementById("btn-reset"),
  btnSkip: document.getElementById("btn-skip"),
  btnPickSubject: document.getElementById("btn-pick-subject"),
  stageAvulso: document.getElementById("stage-avulso"),
  focoIdleGrid: document.getElementById("foco-idle-grid"),
  focoIdleSubjects: document.getElementById("foco-idle-subjects"),
  focoIdleSubjectList: document.getElementById("foco-idle-subject-list"),
  focoIdleTopics: document.getElementById("foco-idle-topics"),
  focoIdleSelectedName: document.getElementById("foco-idle-selected-name"),
  focoIdleSelectedSwatch: document.getElementById("foco-idle-selected-swatch"),
  focoIdleTopic: document.getElementById("foco-idle-topic"),
  focoIdleSeq: document.getElementById("foco-idle-seq"),
  focoIdleSeqLabel: document.getElementById("foco-idle-seq-label"),
  focoIdleCycle: document.getElementById("foco-idle-cycle"),
  focoIdleLibraryList: document.getElementById("foco-idle-library-list"),
  idleNoteNew: document.getElementById("idle-note-new"),
  idleDocNew: document.getElementById("idle-doc-new"),
  idleStatToday: document.getElementById("idle-stat-today-value"),
  idleStatWeek: document.getElementById("idle-stat-week-value"),
  idleStatStreak: document.getElementById("idle-stat-streak-value"),
  idleStatSessions: document.getElementById("idle-stat-sessions-value"),
  idleStatReviews: document.getElementById("idle-stat-reviews-value"),
  idleStatLast: document.getElementById("idle-stat-last-value"),
  shortcutsOpen: document.getElementById("shortcuts-open"),
  shortcutsSheet: document.getElementById("shortcuts-sheet"),
  shortcutsClose: document.getElementById("shortcuts-close"),
  shortcutsBody: document.getElementById("shortcuts-body"),
  idleOpenSubjects: document.getElementById("idle-open-subjects"),
  idleOpenLibrary: document.getElementById("idle-open-library"),
  sessionMeta: document.getElementById("session-meta"),
  syncStatus: document.getElementById("sync-status"),
  statSessions: document.getElementById("stat-sessions"),
  statMinutes: document.getElementById("stat-minutes"),
  stageIdle: document.getElementById("stage-idle"),
  stageRunning: document.getElementById("stage-running"),
  sessionPlan: document.getElementById("session-plan"),
  sessionPlanPresets: document.getElementById("session-plan-presets"),
  sessionPlanRecent: document.getElementById("session-plan-recent"),
  sessionPlanSummary: document.getElementById("session-plan-summary"),
  sessionPlanCustom: document.getElementById("session-plan-custom"),
  sessionPlanCustomToggle: document.getElementById("session-plan-custom-toggle"),
  sessionPlanFocus: document.getElementById("session-plan-focus"),
  sessionPlanBreak: document.getElementById("session-plan-break"),
  sessionPlanCycles: document.getElementById("session-plan-cycles"),
  sessionPlanNoBreak: document.getElementById("session-plan-nobreak"),
  sessionPlanApply: document.getElementById("session-plan-apply"),
  sessionPlanRunning: document.getElementById("session-plan-running"),
  stageNext: document.getElementById("stage-next"),
  stageNextKicker: document.getElementById("stage-next-kicker"),
  stageNextSubject: document.getElementById("stage-next-subject"),
  stageNextGoal: document.getElementById("stage-next-goal"),
  stageNextWhen: document.getElementById("stage-next-when"),
  stageNextNote: document.getElementById("stage-next-note"),
  stageNextNoteTitle: document.getElementById("stage-next-note-title"),
  stageNextNoteBody: document.getElementById("stage-next-note-body"),
  stageNextLinks: document.getElementById("stage-next-links"),
  stageNextStart: document.getElementById("stage-next-start"),
  stageRunSubject: document.getElementById("stage-run-subject"),
  stageRunGoal: document.getElementById("stage-run-goal"),
  stageRunAsideSubject: document.getElementById("stage-run-aside-subject"),
  stageRunAsideGoal: document.getElementById("stage-run-aside-goal"),
  stageRunNext: document.getElementById("stage-run-next"),
  stageRunNextKicker: document.getElementById("stage-run-next-kicker"),
  stageRunNextTitle: document.getElementById("stage-run-next-title"),
  stageRunNextWhen: document.getElementById("stage-run-next-when"),
  stageRunSubjects: document.getElementById("stage-run-subjects"),
  stageRunNote: document.getElementById("stage-run-note"),
  stageRunNoteTitle: document.getElementById("stage-run-note-title"),
  stageRunNoteBody: document.getElementById("stage-run-note-body"),
  stageRunNoteEditor: document.getElementById("stage-run-note-editor"),
  stageRunNoteEmpty: document.getElementById("stage-run-note-empty"),
  stageNoteEdit: document.getElementById("stage-note-edit"),
  stageWritingFocus: document.getElementById("stage-writing-focus"),
  stageSplitter: document.getElementById("stage-splitter"),
  stageRunLinks: document.getElementById("stage-run-links"),
  navFoco: document.getElementById("nav-foco"),
  subjectsRail: document.getElementById("subjects-rail"),
  ambientBarFill: document.getElementById("ambient-bar-fill"),
  subjectsList: document.getElementById("subjects-list"),
  subjectsFilter: document.getElementById("subjects-filter"),
  timerNewRail: document.getElementById("timer-new-rail"),
  tabbarFoco: document.getElementById("tabbar-foco"),
  tabbarAgenda: document.getElementById("tabbar-agenda"),
  tabbarMaterias: document.getElementById("tabbar-materias"),
  tabbarNotas: document.getElementById("tabbar-notas"),
  tabbarDocs: document.getElementById("tabbar-docs"),
  tabbarEdital: document.getElementById("tabbar-edital"),
  editalPanel: document.getElementById("edital-panel"),
  editalOpen: document.getElementById("edital-open"),
  noteTopic: document.getElementById("note-topic"),
  documentTopic: document.getElementById("document-topic"),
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
  settingLatex: document.getElementById("setting-latex"),
  settingAccentPrimary: document.getElementById("setting-accent-primary"),
  settingAccentSecondary: document.getElementById("setting-accent-secondary"),
  settingLocale: document.getElementById("setting-locale"),
  settingLocaleBtn: document.getElementById("setting-locale-btn"),
  settingLocaleMenu: document.getElementById("setting-locale-menu"),
  themePresets: document.getElementById("theme-presets"),
  themeContrast: document.getElementById("theme-contrast"),
  settingVolume: document.getElementById("setting-volume"),
  settingFocusSound: document.getElementById("setting-focus-sound"),
  settingFocusSoundBtn: document.getElementById("setting-focus-sound-btn"),
  settingFocusSoundMenu: document.getElementById("setting-focus-sound-menu"),
  settingBreakSound: document.getElementById("setting-break-sound"),
  settingBreakSoundBtn: document.getElementById("setting-break-sound-btn"),
  settingBreakSoundMenu: document.getElementById("setting-break-sound-menu"),
  settingSoundRepeats: document.getElementById("setting-sound-repeats"),
  settingLoopAlarm: document.getElementById("setting-loop-alarm"),
  settingAmbient: document.getElementById("setting-ambient"),
  settingVibrate: document.getElementById("setting-vibrate"),
  settingVibratePattern: document.getElementById("setting-vibrate-pattern"),
  settingVibratePatternBtn: document.getElementById("setting-vibrate-pattern-btn"),
  settingVibratePatternMenu: document.getElementById("setting-vibrate-pattern-menu"),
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
  docsOpen: document.getElementById("docs-open"),
  notesClose: document.getElementById("notes-close"),
  notesPanel: document.getElementById("notes-panel"),
  notesListsToggle: document.getElementById("notes-lists-toggle"),
  noteNewHeader: document.getElementById("note-new-header"),
  documentNewHeader: document.getElementById("document-new-header"),
  notesMetaToggle: document.getElementById("notes-meta-toggle"),
  editorFocusToggle: document.getElementById("editor-focus-toggle"),
  editorFocusExit: document.getElementById("editor-focus-exit"),
  notesShortcutsHelp: document.getElementById("notes-shortcuts-help"),
  noteMetaDrawer: document.getElementById("note-meta-drawer"),
  documentMetaDrawer: document.getElementById("document-meta-drawer"),
  tabTimers: document.getElementById("tab-timers"),
  tabNotes: document.getElementById("tab-notes"),
  tabDocuments: document.getElementById("tab-documents"),
  timersPane: document.getElementById("timers-pane"),
  notesPane: document.getElementById("notes-pane"),
  documentsPane: document.getElementById("documents-pane"),
  documentsSearch: document.getElementById("documents-search"),
  documentsTimerFilter: document.getElementById("documents-timer-filter"),
  documentsTimerFilterBtn: document.getElementById("documents-timer-filter-btn"),
  documentsTimerFilterMenu: document.getElementById("documents-timer-filter-menu"),
  documentsEditorBack: document.getElementById("documents-editor-back"),
  documentUpload: document.getElementById("document-upload"),
  documentsImportZip: document.getElementById("documents-import-zip"),
  documentsExportZip: document.getElementById("documents-export-zip"),
  documentsZipInput: document.getElementById("documents-zip-input"),
  documentNew: document.getElementById("document-new"),
  documentEditor: document.getElementById("document-editor"),
  documentTitle: document.getElementById("document-title"),
  documentTimer: document.getElementById("document-timer"),
  documentTimerBtn: document.getElementById("document-timer-btn"),
  documentTimerMenu: document.getElementById("document-timer-menu"),
  documentBody: document.getElementById("document-body"),
  documentPreviewBody: document.getElementById("document-preview-body"),
  documentEditorChrome: document.getElementById("document-editor-chrome"),
  documentEditorMount: document.getElementById("document-editor-mount"),
  documentToolbar: document.getElementById("document-toolbar"),
  documentEditorHint: document.getElementById("document-editor-hint"),
  documentEditorSurface: document.getElementById("document-editor-surface"),
  documentsEditorEmpty: document.getElementById("documents-editor-empty"),
  documentHelp: document.getElementById("document-help"),
  documentHelpPopover: document.getElementById("document-help-popover"),
  documentHelpMenu: document.getElementById("document-help-menu"),
  documentModeToggle: document.getElementById("document-mode-toggle"),
  documentModeRead: document.getElementById("document-mode-read"),
  documentModeEdit: document.getElementById("document-mode-edit"),
  agendaRangeLabel: document.getElementById("agenda-range-label"),
  documentBacklinks: document.getElementById("document-backlinks"),
  documentBacklinksList: document.getElementById("document-backlinks-list"),
  documentAnnotations: document.getElementById("document-annotations"),
  documentCopyBlock: document.getElementById("document-copy-block"),
  documentCancel: document.getElementById("document-cancel"),
  documentDelete: document.getElementById("document-delete"),
  documentsList: document.getElementById("documents-list"),
  wikiSuggest: document.getElementById("wiki-suggest"),
  timerNew: document.getElementById("timer-new"),
  timerEditor: document.getElementById("timer-editor"),
  timerName: document.getElementById("timer-name"),
  timerSubject: document.getElementById("timer-subject"),
  timerColorSwatches: document.getElementById("timer-color-swatches"),
  timerIcon: document.getElementById("timer-icon"),
  timerIconBtn: document.getElementById("timer-icon-btn"),
  timerIconMenu: document.getElementById("timer-icon-menu"),
  timerFocus: document.getElementById("timer-focus"),
  timerShort: document.getElementById("timer-short"),
  timerLong: document.getElementById("timer-long"),
  timerEvery: document.getElementById("timer-every"),
  timerCancel: document.getElementById("timer-cancel"),
  timerArchive: document.getElementById("timer-archive"),
  timersList: document.getElementById("timers-list"),
  notesSearch: document.getElementById("notes-search"),
  notesTimerFilter: document.getElementById("notes-timer-filter"),
  notesTimerFilterBtn: document.getElementById("notes-timer-filter-btn"),
  notesTimerFilterMenu: document.getElementById("notes-timer-filter-menu"),
  notesEditorBack: document.getElementById("notes-editor-back"),
  notesEditorEmpty: document.getElementById("notes-editor-empty"),
  notesExportPdf: document.getElementById("notes-export-pdf"),
  noteNew: document.getElementById("note-new"),
  noteEditor: document.getElementById("note-editor"),
  noteTitle: document.getElementById("note-title"),
  noteToolbar: document.getElementById("note-toolbar"),
  noteEditorMount: document.getElementById("note-editor-mount"),
  noteReadPreview: document.getElementById("note-read-preview"),
  noteRawToggle: document.getElementById("note-raw-toggle"),
  noteRawMarkdown: document.getElementById("note-raw-markdown"),
  noteImageStatus: document.getElementById("note-image-status"),
  documentImageStatus: document.getElementById("document-image-status"),
  noteEditorHint: document.getElementById("note-editor-hint"),
  noteSession: document.getElementById("note-session"),
  noteSessionBtn: document.getElementById("note-session-btn"),
  noteSessionMenu: document.getElementById("note-session-menu"),
  noteTimer: document.getElementById("note-timer"),
  noteTimerBtn: document.getElementById("note-timer-btn"),
  noteTimerMenu: document.getElementById("note-timer-menu"),
  notePinned: document.getElementById("note-pinned"),
  noteLinksList: document.getElementById("note-links-list"),
  noteLinkTitle: document.getElementById("note-link-title"),
  noteLinkUrl: document.getElementById("note-link-url"),
  noteLinkAdd: document.getElementById("note-link-add"),
  noteLinkError: document.getElementById("note-link-error"),
  noteCancel: document.getElementById("note-cancel"),
  noteExportPdf: document.getElementById("note-export-pdf"),
  noteDelete: document.getElementById("note-delete"),
  notesList: document.getElementById("notes-list"),
  stageNoteOpenPanel: document.getElementById("stage-note-open-panel"),
  activeTimerChip: document.getElementById("active-timer-chip"),
  agendaOpen: document.getElementById("agenda-open"),
  agendaClose: document.getElementById("agenda-close"),
  agendaPanel: document.getElementById("agenda-panel"),
  agendaPrev: document.getElementById("agenda-prev"),
  agendaToday: document.getElementById("agenda-today"),
  agendaNext: document.getElementById("agenda-next"),
  agendaHeading: document.getElementById("agenda-heading"),
  agendaViewDay: document.getElementById("agenda-view-day"),
  agendaViewWeek: document.getElementById("agenda-view-week"),
  agendaViewMonth: document.getElementById("agenda-view-month"),
  agendaRangeToggle: document.getElementById("agenda-range-toggle"),
  agendaBoard: document.getElementById("agenda-board"),
  scheduleModal: document.getElementById("schedule-modal"),
  scheduleTitle: document.getElementById("schedule-title"),
  scheduleClose: document.getElementById("schedule-close"),
  scheduleForm: document.getElementById("schedule-form"),
  scheduleId: document.getElementById("schedule-id"),
  scheduleTimer: document.getElementById("schedule-timer"),
  scheduleTimerBtn: document.getElementById("schedule-timer-btn"),
  scheduleTimerMenu: document.getElementById("schedule-timer-menu"),
  scheduleSubject: document.getElementById("schedule-subject"),
  scheduleGoal: document.getElementById("schedule-goal"),
  scheduleStart: document.getElementById("schedule-start"),
  scheduleDate: document.getElementById("schedule-date"),
  scheduleTime: document.getElementById("schedule-time"),
  scheduleDuration: document.getElementById("schedule-duration"),
  scheduleNote: document.getElementById("schedule-note"),
  scheduleNoteBtn: document.getElementById("schedule-note-btn"),
  scheduleNoteMenu: document.getElementById("schedule-note-menu"),
  scheduleLinksList: document.getElementById("schedule-links-list"),
  scheduleLinkTitle: document.getElementById("schedule-link-title"),
  scheduleLinkUrl: document.getElementById("schedule-link-url"),
  scheduleLinkAdd: document.getElementById("schedule-link-add"),
  scheduleLinkError: document.getElementById("schedule-link-error"),
  scheduleError: document.getElementById("schedule-error"),
  scheduleCancel: document.getElementById("schedule-cancel"),
  scheduleDelete: document.getElementById("schedule-delete"),
  agendaSummaryTotal: document.getElementById("agenda-summary-total"),
  agendaDonut: document.getElementById("agenda-donut"),
  agendaSubjectList: document.getElementById("agenda-subject-list"),
  agendaEmpty: document.getElementById("agenda-empty"),
  agendaDetail: document.getElementById("agenda-detail"),
  agendaDetailTitle: document.getElementById("agenda-detail-title"),
  agendaDetailClose: document.getElementById("agenda-detail-close"),
  agendaDetailBody: document.getElementById("agenda-detail-body"),
  gcalToggle: document.getElementById("gcal-toggle"),
  gcalConnect: document.getElementById("gcal-connect"),
  gcalReconnect: document.getElementById("gcal-reconnect"),
  gcalDisconnect: document.getElementById("gcal-disconnect"),
  gcalAccount: document.getElementById("gcal-account"),
  gcalAccountEmail: document.getElementById("gcal-account-email"),
  gcalPickerWrap: document.getElementById("gcal-picker-wrap"),
  gcalCalendars: document.getElementById("gcal-calendars"),
  gcalStatus: document.getElementById("gcal-status"),
  agendaDonutWrap: document.getElementById("agenda-donut-wrap"),
  landing: document.getElementById("landing"),
  appShell: document.getElementById("app-shell"),
  landingStart: document.getElementById("landing-start"),
  landingEnter: document.getElementById("landing-enter"),
  landingLogin: document.getElementById("landing-login"),
  landingAccount: document.getElementById("landing-account"),
  landingPrivacy: document.getElementById("landing-privacy"),
  landingStartFinal: document.getElementById("landing-start-final"),
  landingTheme: document.getElementById("landing-theme"),
  landingLocales: document.querySelectorAll("[data-landing-locale]"),
  landingShots: document.querySelectorAll("[data-shot]"),
  btnAccountSettings: document.getElementById("btn-account-settings"),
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
  dadosOpen: document.getElementById("dados-open"),
  dadosModal: document.getElementById("dados-modal"),
};

let settings = loadSettings();
let settingsUpdatedAt = localStorage.getItem(STORAGE_SETTINGS_UPDATED) || nowIso();
let stats = loadStats();
let theme = loadTheme();
let themeColors = loadThemeColors();
setLocale(loadLocale());
/** @type {import('./db.js').SessionRecord[]} */
let sessionsCache = [];
/** @type {import('./db.js').NoteRecord[]} */
let notesCache = [];
/** @type {import('./db.js').DocumentRecord[]} */
let documentsCache = [];
/** @type {{ id: string | null, annotations: import('./db.js').DocumentAnnotation[] }} */
let documentDraft = { id: null, annotations: [] };
/** @type {import('./db.js').TimerRecord[]} */
let timersCache = [];
let studyTopicsCache = [];
let studyCycleCache = null;
let studyReviewsCache = [];
let activeReviewId = null;
/** @type {import('./db.js').ScheduledRecord[]} */
let scheduledCache = [];
/** @type {string | null} */
let activeTimerId = localStorage.getItem(ACTIVE_TIMER_ID_KEY) || null;
/** @type {import('./session-plan.js').SessionPlan} */
let sessionPlan = loadSessionPlan();
let sessionPlanCustomOpen = false;
/** @type {string | null} */
let activeScheduledId = null;
let subjectsPage = 0;
const SUBJECTS_PAGE_SIZE = 8;
let ambientExpanded = false;
let agendaFullDay = false;
/** @type {{ startHour: number, endHour: number, hourCount: number }} */
let agendaHourRange = { startHour: SMART_HOUR_START, endHour: SMART_HOUR_END, hourCount: SMART_HOUR_END - SMART_HOUR_START };
/** @type {{ col: Element, start: Date, end: Date, moved: boolean } | null} */
let agendaCreateDrag = null;
/** @type {{ id: string | null, links: { title?: string, url: string }[] }} */
let scheduleDraft = { id: null, links: [] };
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
/** @type {'timers' | 'notes'} */
let sideTab = "notes";
/** @type {{ id: string | null, color: string }} */
let timerDraft = { id: null, color: TIMER_COLORS[0] };
/** @type {'day' | 'week' | 'month'} */
let agendaView = "week";
let agendaAnchor = new Date();
/** @type {import('./agenda.js').AgendaBlock[]} */
let agendaBlocks = [];
/** @type {object[]} */
let gcalEventsCache = [];

/** @type {{ id: string | null, links: import('./db.js').NoteLink[] }} */
let noteDraft = { id: null, links: [] };
let notesOpenPreferred = localStorage.getItem(STORAGE_NOTES_OPEN) !== "0";
let notesTimerFilter = (() => {
  try {
    return localStorage.getItem(STORAGE_NOTES_TIMER_FILTER) || "";
  } catch {
    return "";
  }
})();
/** @type {any | null} */
let katexInstance = null;
let zenMode = false;
let reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");

async function ensureKatexReady() {
  if (!settings.latex) return null;
  if (katexInstance) return katexInstance;
  try {
    katexInstance = await loadKatex();
  } catch (err) {
    console.warn("KaTeX unavailable", err);
    katexInstance = null;
  }
  return katexInstance;
}

function renderNoteMarkdown(source, { limit } = {}) {
  const text = limit != null ? String(source || "").slice(0, limit) : String(source || "");
  return renderMarkdownWithWiki(text, {
    notes: notesCache,
    documents: documentsCache,
    latex: Boolean(settings.latex),
    katex: katexInstance,
  });
}

async function hydrateImagesIn(root) {
  if (!root) return;
  try {
    const { hydrateNoteImages } = await import("./note-images.js");
    await hydrateNoteImages(root);
  } catch (err) {
    console.warn("hydrate images", err);
  }
}

async function renderNoteMarkdownForPrint(source) {
  const html = renderNoteMarkdown(source);
  try {
    const { inlineNoteImagesForPrint } = await import("./note-images.js");
    return await inlineNoteImagesForPrint(html);
  } catch {
    return html;
  }
}

function setNoteImageStatusSafe(statusEl, message, opts) {
  if (!statusEl) return;
  statusEl.hidden = !message;
  statusEl.textContent = message || "";
  statusEl.classList.toggle("is-error", Boolean(opts?.error && message));
}

async function insertImagesIntoTextarea(area, files, statusEl) {
  if (!area || !files?.length) return;
  const { storeNoteImageFile, markdownForImage } = await import("./note-images.js");
  for (const file of files) {
    try {
      setNoteImageStatusSafe(statusEl, t("images.uploading"));
      const stored = await storeNoteImageFile(file, {
        onStatus: (msg) => setNoteImageStatusSafe(statusEl, msg),
      });
      const md = markdownForImage(stored.src, stored.alt);
      const start = area.selectionStart ?? area.value.length;
      const end = area.selectionEnd ?? start;
      const before = area.value.slice(0, start);
      const after = area.value.slice(end);
      const padBefore = before && !before.endsWith("\n") ? "\n" : "";
      const padAfter = after && !after.startsWith("\n") ? "\n" : "";
      area.value = `${before}${padBefore}${md}${padAfter}${after}`;
      const caret = (before + padBefore + md).length;
      area.selectionStart = area.selectionEnd = caret;
      area.dispatchEvent(new Event("input", { bubbles: true }));
      setNoteImageStatusSafe(statusEl, "");
    } catch (err) {
      setNoteImageStatusSafe(statusEl, err instanceof Error ? err.message : t("images.error"), {
        error: true,
      });
    }
  }
}

async function insertImageUrlIntoTextarea(area, url) {
  if (!area || !url) return false;
  const { markdownForImage, looksLikeImageUrl } = await import("./note-images.js");
  if (!looksLikeImageUrl(url)) return false;
  const md = markdownForImage(url, t("images.altDefault"));
  const start = area.selectionStart ?? area.value.length;
  const end = area.selectionEnd ?? start;
  area.value = `${area.value.slice(0, start)}${md}${area.value.slice(end)}`;
  area.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}

async function handleEditorImagePaste(event, area, statusEl) {
  const { clipboardImageFiles, looksLikeImageUrl } = await import("./note-images.js");
  const files = clipboardImageFiles(event.clipboardData);
  if (files.length) {
    event.preventDefault();
    await insertImagesIntoTextarea(area, files, statusEl);
    return true;
  }
  const text = (event.clipboardData?.getData("text/plain") || "").trim();
  if (looksLikeImageUrl(text) && area) {
    event.preventDefault();
    await insertImageUrlIntoTextarea(area, text);
    return true;
  }
  return false;
}

async function handleEditorImageDrop(event, area, statusEl) {
  const { dataTransferImageFiles } = await import("./note-images.js");
  const files = dataTransferImageFiles(event.dataTransfer);
  if (!files.length) return false;
  event.preventDefault();
  await insertImagesIntoTextarea(area, files, statusEl);
  return true;
}

async function refreshMarkdownViews() {
  if (settings.latex) await ensureKatexReady();
  if (!els.notesPanel.hidden) renderNotesList();
  renderStudyStage();
}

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
  return saved === "light" || saved === "dark" ? saved : "light";
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", theme);
  const nextKey = theme === "dark" ? "theme.next.light" : "theme.next.dark";
  els.themeToggle?.setAttribute("aria-label", t("theme.toggle", { next: t(nextKey) }));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", "#1F1D4F");
  applyAccentVars(themeColors, theme === "dark" ? "dark" : "light");
  updateThemeContrastHint();
  renderLandingShots();
}

/** Screenshots exist per theme and locale; only load them while the landing is on screen. */
function renderLandingShots() {
  if (!els.landing || els.landing.hidden) return;
  const variant = `${theme === "dark" ? "dark" : "light"}-${getLocale()}`;
  els.landingShots.forEach((el) => {
    const src = `assets/landing/${el.dataset.shot}-${variant}.webp`;
    const attr = el.tagName === "SOURCE" ? "srcset" : "src";
    if (el.getAttribute(attr) !== src) el.setAttribute(attr, src);
  });
  els.landingLocales.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.landingLocale === getLocale()));
  });
}

function localizedPlanLabel(plan) {
  const p = normalizeSessionPlan(plan);
  const preset = SESSION_PRESETS.find((item) => item.id === p.id);
  if (preset) return t(`session.preset.${preset.id}`);
  if (p.noBreak) return t("session.plan.customNoBreak", { focus: p.focus });
  return `${p.focus} / ${p.shortBreak}`;
}

function localizedPlanSummary(plan) {
  const p = normalizeSessionPlan(plan);
  if (p.noBreak) return t("session.plan.noBreak", { focus: p.focus });
  return t("session.plan.summary", {
    focus: p.focus,
    short: p.shortBreak,
    cycles: p.sessionsUntilLong,
  });
}

function timerIconLabel(icon) {
  return t(`icon.${icon}`) || icon;
}

function localizedUserLabel(value, fallbackKey = "stage.studyDefault") {
  const raw = String(value || "").trim();
  if (!raw) return t(fallbackKey);
  if (raw === "Geral") return t("timer.defaultName");
  return raw;
}

function applyLocale(locale) {
  setLocale(locale);
  saveLocale(getLocale());
  applyDomI18n(document);
  fillSettingsForm();
  applyTheme();
  renderThemePresets();
  updateNoteEditorHint();
  updateDocumentEditorHint();
  render();
  renderSessionPlan();
  renderAccount();
  setAuthMode(authMode);
  updateNoteEditorHint();
  renderNotesList();
  renderDocumentsList();
  if (els.timerColorSwatches) els.timerColorSwatches.dataset.ready = "";
  ensureTimerEditorChrome();
  renderTimersList();
  renderSubjectsRail();
  renderFocoIdle();
  renderHistory();
  if (dadosPanel?.isOpen()) dadosPanel.renderGroups();
  updateGcalChrome();
  if (els.agendaPanel && !els.agendaPanel.hidden) renderAgenda().catch(() => {});
  if (els.noteEditorMount && !els.noteEditorMount.hidden) {
    const md = getMarkdown() || els.noteRawMarkdown?.value || "";
    void mountNotesEditor({
      element: els.noteEditorMount,
      toolbar: els.noteToolbar,
      rawToggle: els.noteRawToggle,
      rawArea: els.noteRawMarkdown,
      initialMarkdown: md,
      enableMath: Boolean(settings.latex),
      onChange: () => scheduleNoteAutosave(),
    }).catch(() => {});
  }
}

function updateThemeContrastHint() {
  if (!els.themeContrast) return;
  const aa = ensureAaBackground(themeColors.primary);
  const ratio = contrastRatio(aa.fg, aa.bg);
  const ok = meetsAa(aa.fg, aa.bg);
  els.themeContrast.textContent = t("settings.contrast", {
    ratio: ratio.toFixed(2),
    status: ok ? t("settings.contrast.ok") : t("settings.contrast.low"),
  });
  els.themeContrast.dataset.tone = ok ? "ok" : "warn";
}

function renderThemePresets() {
  if (!els.themePresets) return;
  els.themePresets.innerHTML = THEME_PRESETS.map((p) => {
    const active = themeColors.preset === p.id;
    const label = t(`preset.${p.id}`) || p.label;
    return `<button type="button" class="theme-preset-chip${active ? " is-active" : ""}" data-theme-preset="${p.id}" style="--swatch:${p.primary};--swatch2:${p.secondary}" aria-pressed="${active ? "true" : "false"}">${escapeHtml(label)}</button>`;
  }).join("");
}


function syncNeuMenu(input, btn, menu, items, selected) {
  if (!input || !btn || !menu) return;
  const value = selected == null ? input.value || "" : String(selected);
  input.value = value;
  const match = items.find((it) => it.value === value) || items[0] || { value: "", label: "—" };
  btn.textContent = match.label;
  btn.setAttribute("aria-expanded", "false");
  menu.innerHTML = items
    .map(
      (it) =>
        `<li role="option"><button type="button" data-menu-value="${escapeHtml(it.value)}" aria-selected="${it.value === value ? "true" : "false"}">${escapeHtml(it.label)}</button></li>`
    )
    .join("");
  menu.hidden = true;
}

function wireNeuMenu(wrapSelector, { input, btn, menu, onChange, refill } = {}) {
  btn?.addEventListener("click", (event) => {
    event.preventDefault();
    if (!menu) return;
    const open = menu.hidden;
    if (open && typeof refill === "function") refill();
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
  });
  menu?.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest("[data-menu-value]") : null;
    if (!target) return;
    const value = target.getAttribute("data-menu-value") || "";
    if (input) input.value = value;
    if (btn) {
      btn.textContent = target.textContent || "";
      btn.setAttribute("aria-expanded", "false");
    }
    if (menu) {
      menu.hidden = true;
      menu.querySelectorAll("[aria-selected]").forEach((el) => {
        el.setAttribute("aria-selected", String(el === target));
      });
    }
    onChange?.(value);
  });
  document.addEventListener("click", (event) => {
    if (!menu || menu.hidden) return;
    const t = event.target;
    if (t instanceof Element && t.closest(wrapSelector)) return;
    menu.hidden = true;
    btn?.setAttribute("aria-expanded", "false");
  });
}

function fillAppearanceForm() {
  if (els.settingAccentPrimary) els.settingAccentPrimary.value = themeColors.primary;
  if (els.settingAccentSecondary) els.settingAccentSecondary.value = themeColors.secondary;
  syncNeuMenu(
    els.settingLocale,
    els.settingLocaleBtn,
    els.settingLocaleMenu,
    listLocales().map((l) => ({ value: l.id, label: l.label })),
    getLocale()
  );
  renderThemePresets();
  updateThemeContrastHint();
}

function commitThemeColors(next) {
  themeColors = normalizeThemeColors(next);
  saveThemeColors(themeColors);
  applyTheme();
  updateAtmosphere();
  fillAppearanceForm();
}

function clampInt(value, min, max, fallback) {
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function getEffectivePlan() {
  return normalizeSessionPlan(sessionPlan);
}

function phaseDurationMs(p = phase) {
  // Session plan overrides global settings for the current Avulso / running cycle
  const minutes = planPhaseMinutes(getEffectivePlan(), p);
  return Math.max(1, minutes) * 60 * 1000;
}

function formatTime(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatClock(iso) {
  return formatLocaleTime(iso);
}

function formatDayHeading(dayKey) {
  const [y, m, d] = dayKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const label = new Intl.DateTimeFormat(getLocale(), {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
  return dayKey === todayKey() ? t("history.todayPrefix", { label }) : label;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function updateRing() {
  const remaining = durationMs <= 0 ? 0 : remainingMs / durationMs;
  if (els.ring) {
    els.ring.style.strokeDasharray = `${CIRCUMFERENCE}`;
    els.ring.style.strokeDashoffset = `${CIRCUMFERENCE * (1 - remaining)}`;
  }
  if (els.ambientBarFill) {
    els.ambientBarFill.style.width = `${Math.max(0, Math.min(100, remaining * 100))}%`;
  }
  const wrap = els.timerWrap || document.getElementById("timer-wrap");
  if (wrap) {
    wrap.dataset.phase = phase;
    wrap.classList.toggle("is-ending", Boolean(running && remainingMs > 0 && remainingMs <= 60000));
  }
  document.documentElement.style.setProperty("--phase-remaining", String(Math.max(0, Math.min(1, remaining))));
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
  if (phase === "focus") els.sessionMeta.textContent = t("stage.sessionOf", { current, until });
  else if (phase === "longBreak") els.sessionMeta.textContent = t("stage.afterLong");
  else els.sessionMeta.textContent = t("stage.afterSession", { current: completedFocusInCycle, until });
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
    document.title = t("app.title.paused", { clock });
    return;
  }
  const timer = typeof getActiveTimer === "function" ? getActiveTimer() : null;
  const scheduled = activeScheduledId ? scheduledCache.find((s) => s.id === activeScheduledId) : null;
  const subject = localizedUserLabel(scheduled?.subject || timer?.subject || timer?.name || "", "stage.studyDefault");
  const label = phase === "focus" && subject ? subject : phaseLabel();
  document.title = t("app.title.running", { clock, label, phase: label });
}

function updateAtmosphere() {
  const progress = durationMs ? 1 - remainingMs / durationMs : 0;
  document.documentElement.dataset.phase = phase;
  document.documentElement.style.setProperty("--phase-progress", String(Math.max(0, Math.min(1, progress))));
  document.documentElement.classList.toggle("animations-off", !animationsEnabled());
  // Favicon follows theme accent (aligned with Soft UI accents, not industrial traffic-light hues).
  const color =
    phase === "focus"
      ? themeColors.primary
      : phase === "longBreak"
        ? themeColors.secondary
        : theme === "light"
          ? "#1f7d7c"
          : "#4ec5c5";
  updateFaviconProgress(progress, color, theme === "light" ? "rgba(27,34,41,0.15)" : "rgba(255,255,255,0.15)");
}

function render(announce = false) {
  const clock = formatTime(remainingMs);
  if (els.timeDisplay) els.timeDisplay.textContent = clock;
  if (els.phaseLabel) {
    els.phaseLabel.textContent = phaseLabel();
    els.phaseLabel.dataset.phase = phase;
  }
  if (els.timerWrap) {
    els.timerWrap.dataset.phase = phase;
    els.timerWrap.classList.toggle("is-expanded", ambientExpanded || !running);
  }
  updateDocumentTitle();
  if (els.btnToggle) {
    const label = els.btnToggle.querySelector("span");
    if (label) label.textContent = t("stage.startFocus");
    else els.btnToggle.textContent = t("stage.startFocus");
  }
  if (els.btnPause) {
    const pauseLabel = running ? t("stage.pause") : t("stage.resume");
    els.btnPause.setAttribute("aria-label", pauseLabel);
    els.btnPause.setAttribute("title", pauseLabel);
    els.btnPause.setAttribute("data-i18n-aria-label", running ? "stage.pause" : "stage.resume");
    const use = els.btnPause.querySelector("use");
    if (use) use.setAttribute("href", running ? "#i-pause" : "#i-play");
    const labelEl = els.btnPause.querySelector(".btn-label");
    if (labelEl) labelEl.textContent = pauseLabel;
  }
  updateRing();
  updateSessionMeta();
  updateStatsView();
  updateTaskField();
  updateAtmosphere();
  renderStudyStage();
  const minute = Math.floor(Math.max(0, remainingMs) / 60000);
  if (announce || minute !== lastAnnouncedMinute) {
    lastAnnouncedMinute = minute;
    if (els.timeAnnounce) els.timeAnnounce.textContent = `${phaseLabel()}: ${clock}`;
  }
}

function formatLinksHtml(links) {
  const list = normalizeLinks(links || []);
  if (!list.length) return "";
  return list
    .map((l) => `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.title || l.url)}</a>`)
    .join("");
}

function formatScheduledWhen(block, { isDue = false } = {}) {
  const start = new Date(block.startsAt);
  const end = new Date(block.endsAt);
  const mins = Math.max(5, Math.round((end - start) / 60000));
  const todays = startOfDay(new Date()).getTime() === startOfDay(start).getTime();
  const dayLabel = todays
    ? t("history.todayLabel")
    : new Intl.DateTimeFormat(getLocale(), { weekday: "short", day: "2-digit", month: "short" }).format(start);
  const time = formatLocaleTime(start);
  if (isDue) return t("stage.whenDue", { mins });
  return t("stage.whenAt", { day: dayLabel, time, mins });
}

function resolveSessionNote() {
  const scheduled = activeScheduledId ? scheduledCache.find((s) => s.id === activeScheduledId) : null;
  if (scheduled?.noteId) {
    const linked = notesCache.find((n) => n.id === scheduled.noteId && !n.deletedAt);
    if (linked) return linked;
  }
  return (
    notesCache.find((n) => n.timerId === activeTimerId && n.pinned && !n.deletedAt) ||
    notesCache.find((n) => n.timerId === activeTimerId && !n.deletedAt) ||
    null
  );
}

let stageNoteDraftId = null;
let stageNoteEditing = false;

function renderStageNotePanel(note, linksExtra = []) {
  const links = [...(note?.links || []), ...(linksExtra || [])];
  const hasBody = Boolean(note?.body?.trim());
  if (els.stageRunNoteTitle) els.stageRunNoteTitle.textContent = note?.title || t("stage.note");
  if (els.stageRunNoteBody) {
    els.stageRunNoteBody.hidden = stageNoteEditing || !hasBody;
    els.stageRunNoteBody.innerHTML = hasBody ? renderNoteMarkdown(note.body) : "";
    if (hasBody) void hydrateImagesIn(els.stageRunNoteBody);
    bindReaderScrollports();
    syncReaderFade(els.stageRunNoteBody);
  }
  // Empty invite fills the note area until the user clicks to type.
  if (els.stageRunNoteEmpty) els.stageRunNoteEmpty.hidden = hasBody || stageNoteEditing;
  if (els.stageRunNoteEditor) {
    const showEditor = stageNoteEditing;
    els.stageRunNoteEditor.hidden = !showEditor;
    if (showEditor && document.activeElement !== els.stageRunNoteEditor) {
      els.stageRunNoteEditor.value = note?.body || "";
      els.stageRunNoteEditor.placeholder = t("stage.noteEmptyInvite");
    }
  }
  if (els.stageNoteEdit) {
    const editLabel = stageNoteEditing ? t("stage.save") : t("stage.edit");
    els.stageNoteEdit.setAttribute("aria-label", editLabel);
    els.stageNoteEdit.setAttribute("title", editLabel);
    els.stageNoteEdit.setAttribute("data-i18n-aria-label", stageNoteEditing ? "stage.save" : "stage.edit");
    const use = els.stageNoteEdit.querySelector("use");
    if (use) use.setAttribute("href", stageNoteEditing ? "#i-save" : "#i-edit");
  }
  syncWritingFocusButton();
  if (els.stageRunLinks) els.stageRunLinks.innerHTML = formatLinksHtml(links);
  stageNoteDraftId = note?.id || null;
}

function renderStudyStage() {
  const busy = running || (remainingMs > 0 && remainingMs < durationMs && phase === "focus");
  if (els.stageIdle) els.stageIdle.hidden = busy;
  if (els.stageRunning) els.stageRunning.hidden = !busy;
  // Keep header/tabbar aligned with the view that is actually on screen.
  if (busy && els.notesPanel?.hidden && els.agendaPanel?.hidden) {
    syncChromeNav("foco");
  }

  const due = pickDueScheduled(scheduledCache);
  const next = due || pickNextScheduled(scheduledCache);
  if (els.stageNext) {
    if (!next || busy) {
      els.stageNext.hidden = true;
    } else {
      els.stageNext.hidden = false;
      const isDue = Boolean(due && due.id === next.id);
      if (els.stageNextKicker) els.stageNextKicker.textContent = isDue ? t("stage.now") : t("stage.nextSession");
      if (els.stageNextSubject) els.stageNextSubject.textContent = localizedUserLabel(next.subject);
      if (els.stageNextGoal) els.stageNextGoal.textContent = next.title || "";
      if (els.stageNextWhen) els.stageNextWhen.textContent = formatScheduledWhen(next, { isDue });
      const note = next.noteId ? notesCache.find((n) => n.id === next.noteId && !n.deletedAt) : null;
      if (els.stageNextNote) {
        if (note?.body) {
          els.stageNextNote.hidden = false;
          if (els.stageNextNoteTitle) els.stageNextNoteTitle.textContent = note.title || t("stage.noteFallback");
          if (els.stageNextNoteBody) {
            els.stageNextNoteBody.innerHTML = renderNoteMarkdown(note.body, { limit: 280 });
            void hydrateImagesIn(els.stageNextNoteBody);
          }
        } else {
          els.stageNextNote.hidden = true;
        }
      }
      const linkBag = [...(next.links || []), ...(note?.links || [])];
      if (els.stageNextLinks) els.stageNextLinks.innerHTML = formatLinksHtml(linkBag);
      if (els.stageNextStart) els.stageNextStart.textContent = isDue ? t("stage.startNow") : t("stage.startThisSession");
      els.stageNext.dataset.scheduledId = next.id;
    }
  }

  const timer = getActiveTimer();
  const scheduled = activeScheduledId ? scheduledCache.find((s) => s.id === activeScheduledId) : null;
  const subject = localizedUserLabel(scheduled?.subject || timer?.subject || timer?.name || "");
  const goal = els.taskLabel?.value?.trim() || scheduled?.title || "";
  if (els.stageRunSubject) els.stageRunSubject.textContent = subject;
  if (els.stageRunGoal) els.stageRunGoal.textContent = goal || t("stage.noGoal");
  if (els.stageRunAsideSubject) els.stageRunAsideSubject.textContent = subject;
  if (els.stageRunAsideGoal) els.stageRunAsideGoal.textContent = goal || t("stage.noGoal");

  if (busy) {
    const note = resolveSessionNote();
    renderStageNotePanel(note, scheduled?.links || []);
  }
  if (els.sessionPlanRunning) {
    els.sessionPlanRunning.hidden = !busy;
    if (busy) els.sessionPlanRunning.textContent = localizedPlanSummary(getEffectivePlan());
  }

  // Upcoming block preview in the running aside (skip the active scheduled one).
  if (els.stageRunNext) {
    const upcoming =
      busy &&
      pickNextScheduled(scheduledCache.filter((s) => !activeScheduledId || s.id !== activeScheduledId));
    if (!upcoming) {
      els.stageRunNext.hidden = true;
    } else {
      els.stageRunNext.hidden = false;
      if (els.stageRunNextKicker) els.stageRunNextKicker.textContent = t("stage.nextSession");
      if (els.stageRunNextTitle) els.stageRunNextTitle.textContent = upcoming.title || upcoming.subject || t("stage.studyDefault");
      if (els.stageRunNextWhen) els.stageRunNextWhen.textContent = formatScheduledWhen(upcoming);
    }
  }

  renderFocoIdle({ busy });
}

function formatIdleWhen(iso) {
  if (!iso) return t("idle.neverStudied");
  const date = new Date(iso);
  if (localDayKey(date) === localDayKey()) return t("history.todayLabel");
  return new Intl.DateTimeFormat(getLocale(), { day: "2-digit", month: "short" }).format(date);
}

function renderIdleSequence(plan = getEffectivePlan()) {
  if (!els.focoIdleSeq) return;
  const steps = sequencePreview(plan);
  const max = Math.max(1, ...steps.map((s) => s.minutes || 0));
  els.focoIdleSeq.innerHTML = steps
    .map((step) => {
      const h = Math.max(12, Math.round((step.minutes / max) * 36));
      const w = Math.max(12, Math.round(step.minutes * 0.9));
      const cls = step.kind === "focus" ? "" : step.kind === "long" ? " is-long" : " is-break";
      return `<span class="${cls.trim()}" style="height:${h}px;width:${w}px" title="${step.minutes} min"></span>`;
    })
    .join("");
  if (els.focoIdleSeqLabel) {
    els.focoIdleSeqLabel.textContent = steps.map((step) => String(step.minutes)).join(" · ");
  }
}

function liveTimers() {
  return timersCache.filter((row) => !row.deletedAt && !row.archived);
}

function syncIdleChrome(busy) {
  const idle = !busy && els.stageIdle && !els.stageIdle.hidden;
  els.appLayout?.classList.toggle("foco-idle-wide", Boolean(idle));
  if (idle && els.subjectsRail && getActivePrimaryView() === "foco") {
    els.subjectsRail.hidden = true;
    els.appLayout?.classList.remove("rail-open");
  }
}

function renderFocoIdle({ busy = false } = {}) {
  syncIdleChrome(busy);
  if (busy || !els.focoIdleSubjectList) return;

  const hooks = readIdleHooks();
  const today = localDayKey();
  const weekFrom = startOfWeekKey();
  const todayTotals = focusMinutesInRange(sessionsCache, today, today);
  const weekTotals = focusMinutesInRange(sessionsCache, weekFrom, today);
  const streak = currentStreak(sessionsCache, today);
  const last = lastCompletedFocus(sessionsCache);
  const lastTimer = last?.timerId ? timersCache.find((row) => row.id === last.timerId) : null;
  const lastName = last
    ? localizedUserLabel(last.subject || lastTimer?.name || lastTimer?.subject || "")
    : t("idle.stat.lastEmpty");

  const todayText = formatHoursMinutes(todayTotals.minutes);
  const weekText = formatHoursMinutes(weekTotals.minutes);
  if (els.idleStatToday) {
    els.idleStatToday.textContent = hooks.dailyGoalMinutes
      ? t("idle.stat.vsGoal", { done: todayText, goal: formatHoursMinutes(hooks.dailyGoalMinutes) })
      : todayText;
  }
  if (els.idleStatWeek) {
    els.idleStatWeek.textContent = hooks.weeklyGoalMinutes
      ? t("idle.stat.vsGoal", { done: weekText, goal: formatHoursMinutes(hooks.weeklyGoalMinutes) })
      : weekText;
  }
  if (els.idleStatStreak) {
    els.idleStatStreak.textContent =
      streak === 1 ? t("idle.stat.streakOne") : streak ? t("idle.stat.streakMany", { count: streak }) : t("idle.stat.streakNone");
  }
  if (els.idleStatSessions) els.idleStatSessions.textContent = String(todayTotals.count);
  if (els.idleStatReviews) {
    const pending = hooks.pendingReviews;
    els.idleStatReviews.textContent =
      pending && pending.length ? t("idle.stat.reviewsCount", { count: pending.length }) : t("idle.stat.reviewsEmpty");
  }
  if (els.idleStatLast) els.idleStatLast.textContent = lastName;

  const timers = liveTimers();
  const weekMinutes = timers.map((timer) => subjectWeekMinutes(sessionsCache, timer.id, weekFrom, today));
  const maxWeek = Math.max(1, ...weekMinutes, 1);
  els.focoIdleSubjectList.innerHTML =
    timers
      .map((timer, index) => {
        const active = timer.id === activeTimerId;
        const minutes = weekMinutes[index];
        const pct = Math.round((minutes / maxWeek) * 100);
        const studied = lastStudiedAt(sessionsCache, timer.id);
        const name = localizedUserLabel(timer.name || timer.subject, "subjects.title");
        return `<button type="button" class="foco-idle-subject${active ? " is-active" : ""}" role="option" aria-selected="${active ? "true" : "false"}" data-idle-timer="${escapeHtml(timer.id)}" style="--timer-color:${escapeHtml(timer.color || TIMER_COLORS[0])}">
          <span class="foco-idle-subject-swatch" aria-hidden="true"></span>
          <strong>${escapeHtml(name)}</strong>
          <span class="foco-idle-subject-meta">${escapeHtml(t("idle.weekHours", { hours: formatHoursMinutes(minutes) }))}</span>
          <span class="foco-idle-subject-meta">${escapeHtml(studied ? t("idle.lastStudied", { when: formatIdleWhen(studied) }) : t("idle.neverStudied"))}</span>
          <span class="foco-idle-hours" aria-hidden="true"><span style="--hours:${pct}%"></span></span>
        </button>`;
      })
      .join("") || `<p class="foco-idle-empty">${escapeHtml(t("idle.subjectsEmpty"))}</p>`;

  const timer = getActiveTimer();
  const accent = timer?.color || TIMER_COLORS[0];
  els.stageAvulso?.style.setProperty("--idle-accent", accent);
  document.getElementById("foco-idle-strip")?.style.setProperty("--idle-accent", accent);
  els.focoIdleLibraryList?.style.setProperty("--idle-accent", accent);
  if (els.focoIdleSelectedName) els.focoIdleSelectedName.textContent = localizedUserLabel(timer?.name || timer?.subject || "");
  if (els.focoIdleSelectedSwatch) els.focoIdleSelectedSwatch.style.background = accent;

  const topics = hooks.topicsForTimer && timer ? hooks.topicsForTimer(timer.id) : null;
  if (els.focoIdleTopics) {
    if (topics && topics.length) {
      els.focoIdleTopics.hidden = false;
      els.focoIdleTopics.innerHTML = topics
        .map((topic) => `<button type="button" class="foco-idle-topic-row${topic.selected ? " is-active" : ""}" data-idle-topic="${escapeHtml(topic.id || "")}">${escapeHtml(topic.title || topic.name || "")}</button>`)
        .join("");
    } else {
      els.focoIdleTopics.hidden = true;
      els.focoIdleTopics.innerHTML = "";
    }
  }
  if (els.focoIdleTopic) {
    const topicLabel = topics?.find((topic) => topic.selected)?.title;
    els.focoIdleTopic.hidden = !topicLabel;
    els.focoIdleTopic.textContent = topicLabel || "";
  }

  renderReviewQueues();
  if (els.focoIdleCycle) {
    const cycle = cycleNow(studyCycleCache, studyTopicsCache) || hooks.cycleNow;
    if (cycle?.subject) {
      const label = cycle.topic
        ? t("ciclo.now", { subject: cycle.subject, topic: cycle.topic, minutes: cycle.minutes })
        : t("ciclo.nowSubject", { subject: cycle.subject, minutes: cycle.minutes });
      const progress = (studyCycleCache?.items || [])
        .map((item) => `${item.title}: ${item.doneMinutes || 0}/${item.minutes || 0}`)
        .join(" · ");
      const options = (studyCycleCache?.items || [])
        .map((item) => `<option value="${escapeHtml(item.subjectId)}"${item.subjectId === cycle.subjectId ? " selected" : ""}>${escapeHtml(item.title)}</option>`)
        .join("");
      els.focoIdleCycle.hidden = false;
      els.stageIdle?.classList.add("has-cycle");
      els.focoIdleCycle.innerHTML = `
        <p class="foco-idle-cycle-now">${escapeHtml(label)}</p>
        <p class="foco-idle-cycle-progress">${escapeHtml(progress)}</p>
        <div class="foco-idle-cycle-actions">
          <button type="button" class="btn btn-primary btn-compact" id="ciclo-start">${escapeHtml(t("ciclo.start"))}</button>
          <button type="button" class="btn btn-secondary btn-compact" id="ciclo-skip">${escapeHtml(t("ciclo.skip"))}</button>
          <label class="sr-only" for="ciclo-switch">${escapeHtml(t("ciclo.switch"))}</label>
          <select class="neu-input" id="ciclo-switch">${options}</select>
        </div>`;
    } else {
      els.focoIdleCycle.hidden = true;
      els.stageIdle?.classList.remove("has-cycle");
      els.focoIdleCycle.innerHTML = "";
    }
  }

  if (els.focoIdleLibraryList) {
    const notes = libraryForTimer(notesCache, activeTimerId).slice(0, 8);
    const docs = libraryForTimer(documentsCache, activeTimerId).slice(0, 8);
    const rows = [
      ...notes.map((note) => ({ kind: "note", row: note })),
      ...docs.map((doc) => ({ kind: "doc", row: doc })),
    ].sort((a, b) => {
      if (Boolean(a.row.pinned) !== Boolean(b.row.pinned)) return a.row.pinned ? -1 : 1;
      return String(b.row.updatedAt || "").localeCompare(String(a.row.updatedAt || ""));
    });
    els.focoIdleLibraryList.innerHTML =
      rows
        .map(({ kind, row }) => {
          const title = row.title || (kind === "note" ? t("notes.untitled") : t("docs.untitled"));
          const preview = oneLinePreview(row.body) || t(kind === "note" ? "idle.noteKind" : "idle.docKind");
          const pin = row.pinned ? `<span class="foco-idle-pin">${escapeHtml(t("idle.pinned"))}</span>` : "";
          const idAttr = kind === "note" ? `data-idle-note-id="${escapeHtml(row.id)}"` : `data-idle-document-id="${escapeHtml(row.id)}"`;
          const icon = kind === "note" ? "#i-notas" : "#i-docs";
          return `<article class="foco-idle-item" ${idAttr} tabindex="0">
            <svg class="icon-inline" width="16" height="16" aria-hidden="true"><use href="${icon}"/></svg>
            <span class="foco-idle-item-copy">
              <span class="foco-idle-item-title"><strong>${escapeHtml(title)}</strong>${pin}</span>
              <span class="foco-idle-item-preview">${escapeHtml(preview)}</span>
            </span>
            ${ctxMenuTriggerButton(t("ctx.more"))}
          </article>`;
        })
        .join("") || `<p class="foco-idle-empty">${escapeHtml(t("idle.libraryEmpty"))}</p>`;
  }

  renderIdleSequence();
}

function renderShortcutsSheet() {
  if (!els.shortcutsBody) return;
  const rows = [
    [t("shortcut.space"), t("shortcuts.start")],
    ["1–4", t("shortcuts.durations")],
    ["C", t("shortcuts.customize")],
    ["N", t("shortcuts.newNote")],
    ["D", t("shortcuts.newDoc")],
    ["[ / ]", `${t("shortcuts.prevSubject")} / ${t("shortcuts.nextSubject")}`],
    ["G", t("shortcuts.goal")],
    ["L", t("shortcuts.subjects")],
    ["R", t("shortcuts.reset")],
    ["S", t("shortcuts.skip")],
    ["A", t("shortcuts.agenda")],
    ["Z", t("shortcuts.zen")],
    ["?", t("shortcuts.help")],
    ["Esc", t("shortcuts.closeEsc")],
    ["Alt+↑", t("shortcuts.moveUp")],
    ["Alt+↓", t("shortcuts.moveDown")],
  ];
  els.shortcutsBody.innerHTML = rows
    .map(([key, label]) => `<div class="shortcuts-row"><kbd class="kbd-hint">${escapeHtml(key)}</kbd><span>${escapeHtml(label)}</span></div>`)
    .join("");
}

function openShortcutsSheet() {
  if (!els.shortcutsSheet) return;
  renderShortcutsSheet();
  els.shortcutsSheet.hidden = false;
  if (els.panelOverlay) els.panelOverlay.hidden = false;
  els.shortcutsOpen?.setAttribute("aria-expanded", "true");
  els.shortcutsClose?.focus();
}

function closeShortcutsSheet() {
  if (!els.shortcutsSheet || els.shortcutsSheet.hidden) return;
  els.shortcutsSheet.hidden = true;
  els.shortcutsOpen?.setAttribute("aria-expanded", "false");
  if (els.panelOverlay && !shouldKeepOverlay()) els.panelOverlay.hidden = true;
}

function idleIsVisible() {
  return Boolean(els.stageIdle && !els.stageIdle.hidden);
}

async function selectIdleSubject(id) {
  if (!id) return;
  await selectActiveTimer(id, { reset: true, applySettings: true });
  renderSubjectsRail();
  renderStudyStage();
}

async function cycleIdleSubject(delta) {
  const timers = liveTimers();
  if (!timers.length) return;
  const index = Math.max(0, timers.findIndex((row) => row.id === activeTimerId));
  const next = timers[(index + delta + timers.length) % timers.length];
  await selectIdleSubject(next.id);
  const btn = els.focoIdleSubjectList?.querySelector(`[data-idle-timer="${CSS.escape(next.id)}"]`);
  btn?.focus();
}

async function startIdleNote() {
  await openNotes({ preferActiveTimer: true });
  await startNoteEditor({ sessionId: lastLoggedSessionId, timerId: activeTimerId || null });
}

async function startIdleDocument() {
  await openDocuments();
  await startDocumentEditor({ timerId: activeTimerId || null });
}

function setIdlePane(pane) {
  if (!els.focoIdleGrid) return;
  const next = pane === "subjects" || pane === "library" ? pane : "start";
  els.focoIdleGrid.dataset.pane = next;
  document.querySelectorAll("[data-idle-pane]").forEach((btn) => {
    const on = btn.getAttribute("data-idle-pane") === next;
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-selected", on ? "true" : "false");
  });
}

function renderSubjectsRail() {
  if (!els.subjectsList) return;
  const q = (els.subjectsFilter?.value || "").trim().toLowerCase();
  let rows = timersCache.filter((t) => !t.deletedAt && !t.archived);
  if (q) rows = rows.filter((t) => (t.name || "").toLowerCase().includes(q) || (t.subject || "").toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(rows.length / SUBJECTS_PAGE_SIZE));
  subjectsPage = Math.min(subjectsPage, pages - 1);
  const slice = rows.slice(subjectsPage * SUBJECTS_PAGE_SIZE, subjectsPage * SUBJECTS_PAGE_SIZE + SUBJECTS_PAGE_SIZE);
  const counts = new Map();
  for (const s of sessionsCache) {
    if (s.deletedAt || s.type !== "foco") continue;
    if (!s.timerId) continue;
    counts.set(s.timerId, (counts.get(s.timerId) || 0) + 1);
  }
  els.subjectsList.innerHTML = slice
    .map((timer) => {
      const active = timer.id === activeTimerId;
      const count = counts.get(timer.id) || 0;
      const subtitle =
        timer.subject && timer.subject !== timer.name
          ? localizedUserLabel(timer.subject)
          : t(count === 1 ? "stage.focusCount" : "stage.focusCount_other", { count });
      return `<div class="subject-row${active ? " is-active" : ""}" style="--timer-color:${escapeHtml(timer.color || TIMER_COLORS[0])}">
        <button type="button" class="subject-chip" data-select-timer="${timer.id}">
          <span class="subject-swatch" aria-hidden="true"></span>
          <span class="subject-copy">
            <strong>${escapeHtml(localizedUserLabel(timer.name, "subjects.title"))}</strong>
            <span class="entry-meta">${escapeHtml(subtitle)}</span>
          </span>
        </button>
        <button type="button" class="btn btn-ghost btn-compact subject-quick" data-quick-timer="${timer.id}" title="${escapeHtml(t("stage.startSubject"))}" aria-label="${escapeHtml(t("stage.start"))}"><svg class="icon-inline" width="16" height="16" aria-hidden="true"><use href="#i-play"/></svg></button>
      </div>`;
    })
    .join("") || `<div class="rail-empty neu-inset-panel"><p>${escapeHtml(t("subjects.empty"))}</p></div>`;
  const pager = document.getElementById("subjects-pager");
  if (pager) {
    pager.hidden = rows.length <= SUBJECTS_PAGE_SIZE;
    const label = document.getElementById("subjects-page-label");
    if (label) label.textContent = `${subjectsPage + 1}/${pages}`;
  }
}

function setMobileTab(view) {
  const map = {
    foco: els.tabbarFoco,
    agenda: els.tabbarAgenda,
    materias: els.tabbarMaterias,
    notas: els.tabbarNotas,
    documentos: els.tabbarDocs,
    edital: els.tabbarEdital,
  };
  for (const [key, btn] of Object.entries(map)) {
    if (!btn) continue;
    const on = key === view;
    btn.classList.toggle("is-active", on);
    if (on) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  }
}

/** Derive chrome view from open panels / rails / side tab. */
function getActivePrimaryView() {
  if (els.editalPanel && !els.editalPanel.hidden) return "edital";
  if (els.agendaPanel && !els.agendaPanel.hidden) return "agenda";
  if (els.notesPanel && !els.notesPanel.hidden) {
    if (sideTab === "documents") return "documentos";
    if (sideTab === "timers") return "materias";
    return "notas";
  }
  if (els.subjectsRail && !els.subjectsRail.hidden && els.appLayout?.classList.contains("rail-open")) {
    return "materias";
  }
  return "foco";
}

function syncChromeNav(view = getActivePrimaryView()) {
  const desktopView = view === "materias" ? "foco" : view;
  setPrimaryNav(desktopView);
  setMobileTab(view);
}

function openSubjectsRail() {
  if (!els.subjectsRail) return;
  els.subjectsRail.hidden = false;
  els.appLayout?.classList.add("rail-open");
  renderSubjectsRail();
  syncChromeNav("materias");
}

function closeSubjectsRail() {
  if (!els.subjectsRail) return;
  els.subjectsRail.hidden = true;
  els.appLayout?.classList.remove("rail-open");
  if (els.notesPanel?.hidden && els.agendaPanel?.hidden) syncChromeNav("foco");
}

async function startScheduledSession(id) {
  const block = scheduledCache.find((s) => s.id === id);
  if (!block) return;
  activeScheduledId = block.id;
  if (block.timerId) await selectActiveTimer(block.timerId, { reset: false, applySettings: true });
  if (els.taskLabel) els.taskLabel.value = block.title || "";
  const startMs = new Date(block.startsAt).getTime();
  const endMs = new Date(block.endsAt).getTime();
  const focusMin = Math.max(5, Math.round((endMs - startMs) / 60000) || getEffectivePlan().focus);
  applySessionPlan(
    {
      focus: focusMin,
      shortBreak: getEffectivePlan().shortBreak,
      longBreak: getEffectivePlan().longBreak,
      sessionsUntilLong: getEffectivePlan().sessionsUntilLong,
      noBreak: false,
      custom: true,
    },
    { reset: true }
  );
  await putScheduled({ ...block, status: "active", updatedAt: nowIso() });
  scheduledCache = await getAllScheduled();
  if (!running) start();
  renderStudyStage();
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
  // Remember custom plans when a focus actually begins
  if (phase === "focus") {
    sessionPlan = saveSessionPlan(sessionPlan);
    rememberRecentPlan(sessionPlan);
    renderSessionPlan();
  }
  if (remainingMs <= 0) remainingMs = durationMs;
  if (!phaseStartedAt) phaseStartedAt = new Date();
  running = true;
  endTimestamp = Date.now() + remainingMs;
  updateTaskField();
  setAmbientTick(Boolean(settings.ambientTick), settings.soundVolume);
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(tick);
  renderStudyStage();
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
  documentsCache = await getAllDocuments();
  const beforeTimers = await getAllTimers({ includeArchived: true, includeDeleted: true });
  const { kept, duplicates } = partitionDuplicateTimers(beforeTimers.filter((t) => !t.deletedAt && !t.archived));
  if (duplicates.length) {
    const winnerByKey = new Map(kept.filter((t) => !t.deletedAt && !t.archived).map((t) => [normalizeTimerNameKey(t.name || t.subject), t.id]));
    const remap = new Map();
    for (const dup of duplicates) {
      const key = normalizeTimerNameKey(dup.name || dup.subject);
      const winner = winnerByKey.get(key);
      if (winner) remap.set(dup.id, winner);
    }
    timersCache = await dedupeTimersByName(beforeTimers.filter((t) => !t.archived));
    if (remap.size) {
      const scheduled = await getAllScheduled({ includeDeleted: true });
      const touched = [];
      for (const row of scheduled) {
        if (row.timerId && remap.has(row.timerId)) {
          touched.push({ ...row, timerId: remap.get(row.timerId), updatedAt: nowIso() });
        }
      }
      if (touched.length) {
        await Promise.all(touched.map((row) => putScheduled(row)));
      }
      if (activeTimerId && remap.has(activeTimerId)) {
        activeTimerId = remap.get(activeTimerId);
        try {
          localStorage.setItem(ACTIVE_TIMER_ID_KEY, activeTimerId);
        } catch {
          /* ignore */
        }
      }
    }
  } else {
    timersCache = kept.filter((t) => !t.deletedAt && !t.archived);
  }
  timersCache = await getAllTimers({ includeArchived: false });
  scheduledCache = await getAllScheduled();
  studyTopicsCache = await getAllStudyTopics();
  const cycles = await getAllStudyCycles();
  studyCycleCache = cycles[0] || null;
  studyReviewsCache = await getAllStudyReviews();
  publishReviewHooks();
  if (!timersCache.length) {
    const created = await putTimer(createDefaultTimerRecord());
    timersCache = [created];
  }
  if (!activeTimerId || !timersCache.some((t) => t.id === activeTimerId)) {
    activeTimerId = timersCache[0].id;
    try {
      localStorage.setItem(ACTIVE_TIMER_ID_KEY, activeTimerId);
    } catch {
      /* ignore */
    }
  }
  syncStatsFromLog();
  updateStatsView();
  updateActiveTimerChip();
  renderStudyStage();
  renderSubjectsRail();
}

function getActiveTimer() {
  return timersCache.find((t) => t.id === activeTimerId) || timersCache[0] || null;
}

function updateActiveTimerChip() {
  if (!els.activeTimerChip) return;
  const timer = getActiveTimer();
  if (!timer) {
    els.activeTimerChip.hidden = true;
    els.activeTimerChip.textContent = "";
    return;
  }
  els.activeTimerChip.hidden = false;
  els.activeTimerChip.textContent = localizedUserLabel(timer.subject || timer.name);
  els.activeTimerChip.style.setProperty("--timer-chip-color", timer.color || TIMER_COLORS[0]);
}

function fillSessionPlanCustomForm(plan = getEffectivePlan()) {
  if (els.sessionPlanFocus) els.sessionPlanFocus.value = String(plan.focus);
  if (els.sessionPlanBreak) {
    els.sessionPlanBreak.value = String(plan.shortBreak);
    els.sessionPlanBreak.disabled = plan.noBreak;
  }
  if (els.sessionPlanCycles) {
    els.sessionPlanCycles.value = String(plan.sessionsUntilLong);
    els.sessionPlanCycles.disabled = plan.noBreak;
  }
  if (els.sessionPlanNoBreak) els.sessionPlanNoBreak.checked = plan.noBreak;
}

function applySessionPlan(plan, { reset = true, remember = false } = {}) {
  sessionPlan = saveSessionPlan(plan);
  if (remember) rememberRecentPlan(sessionPlan);
  fillSessionPlanCustomForm(sessionPlan);
  renderSessionPlan();
  if (reset && !running) {
    resetPhaseTiming();
    render(true);
  }
  renderStudyStage();
}

function renderSessionPlan() {
  const plan = getEffectivePlan();
  if (els.sessionPlanSummary) els.sessionPlanSummary.textContent = localizedPlanSummary(plan);
  if (els.sessionPlanRunning) {
    const busy = running || (remainingMs > 0 && remainingMs < durationMs && phase === "focus");
    els.sessionPlanRunning.hidden = !busy;
    if (busy) els.sessionPlanRunning.textContent = localizedPlanSummary(plan);
  }
  if (els.sessionPlanPresets) {
    els.sessionPlanPresets.innerHTML = SESSION_PRESETS.map((preset, index) => {
      const active = plan.id === preset.id;
      const shortKey = `session.preset.short.${preset.id}`;
      const label = t(shortKey) === shortKey ? t(`session.preset.${preset.id}`) : t(shortKey);
      return `<button type="button" class="session-plan-chip${active ? " is-active" : ""}" data-session-preset="${preset.id}" aria-pressed="${active ? "true" : "false"}" title="${escapeHtml(t(`session.preset.${preset.id}`))} (${index + 1})"><span>${escapeHtml(label)}</span><kbd class="kbd-hint">${index + 1}</kbd></button>`;
    }).join("");
  }
  renderIdleSequence(plan);
  const recent = loadRecentPlans().filter((p) => p.custom);
  if (els.sessionPlanRecent) {
    if (!recent.length) {
      els.sessionPlanRecent.hidden = true;
      els.sessionPlanRecent.innerHTML = "";
    } else {
      els.sessionPlanRecent.hidden = false;
      els.sessionPlanRecent.innerHTML = `<span class="session-plan-recent-label">${escapeHtml(t("session.recent"))}</span>${recent
        .map(
          (p) =>
            `<button type="button" class="session-plan-chip session-plan-chip-recent${plan.id === p.id ? " is-active" : ""}" data-session-recent="${escapeHtml(p.id)}" data-focus="${p.focus}" data-break="${p.shortBreak}" data-long="${p.longBreak}" data-cycles="${p.sessionsUntilLong}" data-nobreak="${p.noBreak ? "1" : "0"}">${escapeHtml(localizedPlanLabel(p))}</button>`
        )
        .join("")}`;
    }
  }
  if (els.sessionPlanCustom) els.sessionPlanCustom.hidden = !sessionPlanCustomOpen;
  if (els.sessionPlanCustomToggle) {
    els.sessionPlanCustomToggle.setAttribute("aria-expanded", sessionPlanCustomOpen ? "true" : "false");
    els.sessionPlanCustomToggle.setAttribute("title", t("idle.customizeTitle"));
  }
  fillSessionPlanCustomForm(plan);
}

function readCustomSessionPlanFromForm() {
  return normalizeSessionPlan({
    focus: els.sessionPlanFocus?.value,
    shortBreak: els.sessionPlanBreak?.value,
    longBreak: els.sessionPlanBreak?.value,
    sessionsUntilLong: els.sessionPlanCycles?.value,
    noBreak: Boolean(els.sessionPlanNoBreak?.checked),
    custom: true,
  });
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
  const active = getActiveTimer();
  const record = {
    id: createId(),
    type: PHASES[phase].type,
    start: startAt.toISOString(),
    end: end.toISOString(),
    plannedDurationMs: durationMs,
    actualDurationMs: Math.round(actual),
    status,
    label: labelRaw ? labelRaw.slice(0, 120) : null,
    timerId: active?.id || null,
    subject: active?.subject || active?.name || null,
    topicId: phase === "focus" ? loadActiveTopicId() || null : null,
    updatedAt: nowIso(),
    deletedAt: null,
  };
  await putSession(record);
  if (record.topicId && record.type === "foco" && record.status === "concluida") {
    const topics = await getAllStudyTopics();
    const topic = topics.find((row) => row.id === record.topicId);
    if (topic && topic.status === "unseen") {
      await putStudyTopic({ ...topic, status: "studied", updatedAt: nowIso() });
    }
    if (studyCycleCache) {
      const credited = creditCycle(studyCycleCache, record, topics);
      if (credited !== studyCycleCache) {
        studyCycleCache = await putStudyCycle({ ...credited, updatedAt: nowIso() });
      }
    }
    if (!activeReviewId) await ensureTopicReviews(record.topicId);
  }
  lastLoggedSessionId = record.id;
  await refreshCaches();
  if (!els.historyPanel.hidden) renderHistory();
  if (els.agendaPanel && !els.agendaPanel.hidden) renderAgenda().catch(() => {});
  renderReviewQueues();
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
  els.alarmTitle.textContent = t("alarm.completed", { phase: finishedLabel });
  els.alarmCopy.textContent = t("alarm.silenceHint");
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
  const doneTitle = t("notify.phaseDone", { phase: phaseLabel(finishedPhase) });
  if (!settings.sound && !(settings.vibrateEnabled && settings.vibratePattern !== "off")) {
    if (settings.notifications) {
      notifyPhase(doneTitle, `${t("stage.startFocus")}: ${phaseLabel()}`, {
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
    showAlarmBanner(phaseLabel(finishedPhase));
  } else if (settings.vibrateEnabled) {
    vibrate(settings.vibratePattern);
  }
  notifyPhase(doneTitle, t("alarm.copy"), {
    enabled: settings.notifications,
  });
}

function advanceFromFocus() {
  const plan = getEffectivePlan();
  if (plan.noBreak) return "focus";
  completedFocusInCycle += 1;
  const untilLong = Math.max(1, plan.sessionsUntilLong || settings.sessionsUntilLong);
  if (completedFocusInCycle >= untilLong) {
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

async function markActiveScheduledDone() {
  if (!activeScheduledId) return;
  const block = scheduledCache.find((s) => s.id === activeScheduledId && !s.deletedAt);
  if (!block || block.status === "done") return;
  await putScheduled({
    ...block,
    status: "done",
    updatedAt: nowIso(),
  });
  scheduledCache = await getAllScheduled();
  activeScheduledId = null;
  scheduleSync();
}

async function completePhase() {
  await flushStageNoteAutosave({ force: true });
  pause();
  remainingMs = 0;
  render(true);
  const finishedPhase = phase;
  const finished = phaseLabel(finishedPhase);
  const plan = getEffectivePlan();
  await logPhase("concluida");
  if (finishedPhase === "focus" && activeReviewId) showReviewGrade();
  if (finishedPhase === "focus") {
    await markActiveScheduledDone();
    if (els.taskLabel) els.taskLabel.value = "";
  }
  // Sem pausa: one continuous focus block — return to idle after completion
  if (finishedPhase === "focus" && plan.noBreak) {
    enterPhase("focus", { auto: false });
    renderStudyStage();
    startEndAlert(finishedPhase);
    if (settings.notifications) {
      notifyPhase(t("notify.phaseDone", { phase: finished }), t("stage.afterLong"), { enabled: true });
    }
    if (els.agendaPanel && !els.agendaPanel.hidden) renderAgenda().catch(() => {});
    return;
  }
  const upcoming = nextPhase();
  enterPhase(upcoming, { auto: true });
  startEndAlert(finishedPhase);
  if (settings.notifications) {
    notifyPhase(t("notify.phaseDone", { phase: finished }), phaseLabel(upcoming), { enabled: true });
  }
  if (els.agendaPanel && !els.agendaPanel.hidden) renderAgenda().catch(() => {});
}

async function skip() {
  await flushStageNoteAutosave({ force: true });
  pause();
  await logPhase("pulada");
  enterPhase(nextPhase(), { auto: settings.autoStart });
}

function populateSoundSelects() {
  const soundItems = SOUND_OPTIONS.map((opt) => ({ value: opt.id, label: t(`sound.${opt.id}`) || opt.label }));
  syncNeuMenu(els.settingFocusSound, els.settingFocusSoundBtn, els.settingFocusSoundMenu, soundItems, settings.focusSound);
  syncNeuMenu(els.settingBreakSound, els.settingBreakSoundBtn, els.settingBreakSoundMenu, soundItems, settings.breakSound);
  syncNeuMenu(
    els.settingVibratePattern,
    els.settingVibratePatternBtn,
    els.settingVibratePatternMenu,
    VIBRATE_OPTIONS.map((opt) => ({ value: opt.id, label: t(`vibrate.${opt.id}`) || opt.label })),
    settings.vibratePattern
  );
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
  if (els.settingLatex) els.settingLatex.checked = Boolean(settings.latex);
  if (els.settingVolume) els.settingVolume.value = String(Math.round((settings.soundVolume ?? 0.7) * 100));
  if (els.settingSoundRepeats) els.settingSoundRepeats.value = String(settings.soundRepeats ?? 3);
  if (els.settingLoopAlarm) els.settingLoopAlarm.checked = Boolean(settings.loopUntilAck);
  if (els.settingAmbient) els.settingAmbient.checked = Boolean(settings.ambientTick);
  if (els.settingVibrate) els.settingVibrate.checked = Boolean(settings.vibrateEnabled);
  fillAppearanceForm();
  populateSoundSelects();
}

function anyPanelOpen() {
  const notesBlocking = !els.notesPanel.hidden && isMobileNotesDrawer();
  return (
    !els.settingsPanel.hidden ||
    !els.historyPanel.hidden ||
    (els.shortcutsSheet && !els.shortcutsSheet.hidden) ||
    !els.dadosModal.hidden ||
    !els.authModal.hidden ||
    notesBlocking ||
    !els.accountMenu.hidden ||
    !els.privacyModal.hidden ||
    (els.agendaPanel && !els.agendaPanel.hidden) ||
    (els.alarmBanner && !els.alarmBanner.hidden)
  );
}

function showLanding() {
  const entering = els.landing.hidden;
  els.landing.hidden = false;
  els.appShell.hidden = true;
  renderLandingShots();
  if (entering) window.scrollTo({ top: 0, behavior: "instant" });
  document.title = t("app.title");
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
  // The app shell locks page scroll, so a scrolled landing must be reset first.
  if (!els.landing.hidden) window.scrollTo({ top: 0, behavior: "instant" });
  els.landing.hidden = true;
  els.appShell.hidden = false;
  // Never clobber OAuth / magic-link / recovery tokens in the hash.
  if (!isAuthCallbackHash()) setAppHash();
  if (settings.latex) void ensureKatexReady().then(() => refreshMarkdownViews());
  render(true);
}

function openPrivacy() {
  els.privacyModal.hidden = false;
  els.panelOverlay.hidden = false;
  els.privacyClose.focus();
}

function shouldKeepOverlay() {
  // Primary views (Foco / Agenda / Notas / Documentos) never use the dim overlay.
  return (
    !els.settingsPanel.hidden ||
    !els.historyPanel.hidden ||
    !els.dadosModal.hidden ||
    !els.authModal.hidden ||
    !els.privacyModal.hidden ||
    (els.scheduleModal && !els.scheduleModal.hidden) ||
    (els.shortcutsSheet && !els.shortcutsSheet.hidden)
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
  if (els.dadosModal) els.dadosModal.hidden = true;
  els.privacyModal.hidden = true;
  if (els.scheduleModal) els.scheduleModal.hidden = true;
  els.panelOverlay.hidden = true;
  if (els.agendaPanel) {
    els.agendaPanel.hidden = true;
    els.agendaOpen?.setAttribute("aria-expanded", "false");
    if (els.agendaDetail) els.agendaDetail.hidden = true;
  }
  if (!els.notesPanel.hidden && isMobileNotesDrawer()) {
    applyNotesOpen(false);
    void hideNoteEditor();
    void hideDocumentEditor();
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
  syncChromeNav(getActivePrimaryView());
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
  els.historyTodayTotal.textContent = t("history.today", { count: todayTotals.count, minutes: todayTotals.minutes });
  els.historyWeekTotal.textContent = t("history.today", { count: weekTotals.count, minutes: weekTotals.minutes });

  if (!sessionsCache.length) {
    els.historyList.innerHTML = `<p class="history-empty">${escapeHtml(t("history.empty"))}</p>`;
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
    const registrosLabel = items.length === 1 ? t("history.recordsOne") : t("history.recordsMany", { count: items.length });
    parts.push(`
      <section class="history-day">
        <header class="history-day-header">
          <h3>${formatDayHeading(dayKey)}</h3>
          <p>${escapeHtml(t("history.daySummary", { count: dayFocus.count, minutes: dayFocus.minutes, records: registrosLabel }))}</p>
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
                        `<li><button type="button" class="linkish" data-open-note="${n.id}">${escapeHtml(n.title || t("notes.untitled"))}</button></li>`
                    )
                    .join("")}</ul>`
                : "";
              return `
                <li class="history-entry" data-status="${item.status}">
                  <div class="entry-main">
                    <strong>${typeLabel(item.type)}</strong>
                    <span class="entry-status">${statusLabel(item.status)}</span>
                    ${label}
                    <span class="entry-meta">${escapeHtml(t("history.planned", { start: formatClock(item.start), end: formatClock(item.end), mins, planned }))}</span>
                    ${notesHtml}
                  </div>
                  <div class="entry-actions">
                    <button type="button" class="btn btn-ghost btn-compact" data-note-session="${item.id}">${escapeHtml(t("history.noteBtn"))}</button>
                    <button type="button" class="btn btn-ghost btn-compact" data-delete-id="${item.id}" aria-label="${escapeHtml(t("history.delete"))}">${escapeHtml(t("history.deleteBtn"))}</button>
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
    latex: els.settingLatex ? els.settingLatex.checked : false,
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
  const active = getActiveTimer();
  if (active) {
    await putTimer({
      ...active,
      focusSeconds: next.focus * 60,
      shortBreakSeconds: next.shortBreak * 60,
      longBreakSeconds: next.longBreak * 60,
      longBreakEvery: next.sessionsUntilLong,
      updatedAt: nowIso(),
    });
    await refreshCaches();
    if (!els.notesPanel.hidden && sideTab === "timers") renderTimersList();
  }
  setAmbientTick(settings.ambientTick && running, settings.soundVolume);
  updateAtmosphere();
  updateNoteEditorHint();
  await refreshMarkdownViews();
  closeSettings();
  await resetPhase();
  scheduleSync();
}

function stampFilename(prefix, ext) {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return `${prefix}-${stamp}.${ext}`;
}

function currentBackupPayload({ includeSettings = true } = {}) {
  return buildExportPayload(sessionsCache, {
    includeSettings,
    settings,
    notes: notesCache,
    timers: timersCache,
    documents: documentsCache,
    scheduled: scheduledCache,
  });
}

async function downloadFullBackup({ includeSettings = true } = {}) {
  await refreshCaches();
  const payload = currentBackupPayload({ includeSettings });
  downloadBlob(JSON.stringify(payload, null, 2), stampFilename("sos-backup", "json"), "application/json;charset=utf-8");
}

async function exportDadosGroup(groupId, formatId, { includeSettings = true } = {}) {
  await refreshCaches();
  try {
    if (groupId === "notes") {
      if (!notesCache.length) {
        showToast(t("dados.nothing"), { tone: "warn" });
        return;
      }
      if (formatId === "csv") {
        downloadBlob(notesToCsv(notesCache), stampFilename("sos-notas", "csv"), "text/csv;charset=utf-8");
      } else if (formatId === "pdf") {
        await exportNotesAsPdf(notesCache, t("notes.exportAll"));
        return;
      } else if (formatId === "odt") {
        const blob = await buildOdtBlob(notesCache.map((n) => ({ title: n.title, body: n.body })));
        downloadBlob(blob, stampFilename("sos-notas", "odt"), "application/vnd.oasis.opendocument.text");
      } else if (formatId === "json") {
        const payload = buildExportPayload([], { notes: notesCache, timers: timersCache });
        downloadBlob(JSON.stringify(payload, null, 2), stampFilename("sos-notas", "json"), "application/json;charset=utf-8");
      } else {
        const blob = await exportObsidianZip([], { notes: notesCache, includeNotes: true });
        downloadBlob(blob, stampFilename("sos-notas", "zip"), "application/zip");
      }
    } else if (groupId === "docs") {
      if (!documentsCache.length) {
        showToast(t("dados.nothing"), { tone: "warn" });
        return;
      }
      if (formatId === "pdf") {
        await ensureKatexReady();
        const win = await exportNotesDocumentsPdf(documentsCache, {
          timers: timersCache,
          renderMarkdown: (src) => renderNoteMarkdownForPrint(src),
          title: t("docs.exportTitle"),
          theme: theme === "dark" ? "dark" : "light",
        });
        if (!win) showToast(t("toast.allowPopups"), { tone: "warn" });
        return;
      }
      if (formatId === "odt") {
        const blob = await buildOdtBlob(documentsCache.map((d) => ({ title: d.title, body: d.body })));
        downloadBlob(blob, stampFilename("sos-documentos", "odt"), "application/vnd.oasis.opendocument.text");
      } else {
        const blob = await exportObsidianZip(documentsCache);
        downloadBlob(blob, stampFilename("sos-obsidian", "zip"), "application/zip");
      }
    } else if (groupId === "sessions") {
      if (formatId === "json") {
        const payload = buildExportPayload(sessionsCache, { notes: [], timers: timersCache, scheduled: scheduledCache });
        downloadBlob(JSON.stringify(payload, null, 2), stampFilename("sos-sessoes", "json"), "application/json;charset=utf-8");
      } else if (formatId === "xlsx") {
        const blob = await buildWorkbookBlob({
          sessions: sessionsCache,
          timers: timersCache,
          scheduled: scheduledCache,
        });
        downloadBlob(blob, stampFilename("sos-sessoes", "xlsx"));
      } else if (formatId === "agenda") {
        downloadBlob(scheduledToCsv(scheduledCache), stampFilename("sos-agenda", "csv"), "text/csv;charset=utf-8");
      } else {
        downloadBlob(sessionsToCsv(sessionsCache), stampFilename("sos-sessoes", "csv"), "text/csv;charset=utf-8");
      }
    } else if (formatId === "xlsx") {
      const blob = await buildWorkbookBlob({
        sessions: sessionsCache,
        timers: timersCache,
        scheduled: scheduledCache,
        notes: notesCache,
        documents: documentsCache,
      });
      downloadBlob(blob, stampFilename("sos-planilha", "xlsx"));
    } else {
      await downloadFullBackup({ includeSettings });
      showToast(t("dados.exported"), { tone: "success" });
      return;
    }
    showToast(t("dados.exported"), { tone: "success" });
  } catch (err) {
    showToast(err instanceof Error ? err.message : t("dados.err.read"), { tone: "error" });
  }
}

let dadosPanel = null;

function openDadosPanel() {
  if (!dadosPanel) return;
  dadosPanel.open();
  els.panelOverlay.hidden = false;
}

function closeDadosPanel() {
  if (dadosPanel?.isOpen()) dadosPanel.close();
  else if (els.dadosModal) els.dadosModal.hidden = true;
  syncOverlay();
}

async function applyDadosImport(parsed, mode, { applySettings = false } = {}) {
  if (mode === "replace") {
    const ok = await uiConfirm({
      title: t("dados.replaceTitle"),
      message: t("dados.replaceMessage"),
      okLabel: t("dados.replaceOk"),
      tone: "danger",
    });
    if (!ok) return false;
    await downloadFullBackup({ includeSettings: true });
    showToast(t("dados.backupSaved"), { tone: "info" });
    const notesOnlyJson =
      parsed.source === "json" &&
      !parsed.sessions.length &&
      parsed.notes.length &&
      !(parsed.documents || []).length &&
      !(parsed.scheduled || []).length;
    if (parsed.source === "timers-csv") {
      await replaceTimers(parsed.timers || []);
    } else if (parsed.source === "notes-csv" || parsed.source === "markdown" || notesOnlyJson) {
      if (parsed.notes.length) await replaceNotes(parsed.notes);
      if (parsed.documents?.length) await replaceDocuments(parsed.documents);
    } else if (parsed.source === "csv") {
      await replaceSessions(parsed.sessions);
    } else if (parsed.source === "obsidian-zip") {
      await replaceDocuments(parsed.documents || []);
      if (parsed.notes.length) await replaceNotes(parsed.notes);
    } else {
      await replaceSessions(parsed.sessions);
      await replaceNotes(parsed.notes);
      if (parsed.timers) await replaceTimers(parsed.timers);
      if (parsed.documents) await replaceDocuments(parsed.documents);
      if (parsed.scheduled) await replaceScheduled(parsed.scheduled);
    }
    localStorage.setItem(STORAGE_LEGACY_STATS, JSON.stringify({ date: todayKey(), sessions: 0, focusMinutes: 0 }));
  } else {
    if (parsed.sessions.length) await putSessions(parsed.sessions);
    if (parsed.notes.length) await putNotes(parsed.notes);
    if (parsed.timers?.length) await putTimers(parsed.timers);
    if (parsed.documents?.length) await putDocuments(parsed.documents);
    if (parsed.scheduled?.length) await putScheduledSessions(parsed.scheduled);
  }
  if (applySettings && parsed.settings) applyImportedSettings(parsed.settings);
  await refreshCaches();
  renderHistory();
  if (!els.notesPanel.hidden) {
    renderNotesList();
    renderTimersList();
    renderDocumentsList();
  }
  showToast(t("dados.imported"), { tone: "success" });
  scheduleSync();
  return true;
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
    latex: Boolean(raw.latex),
  };
  saveSettings();
  updateAtmosphere();
  void refreshMarkdownViews();
}

async function onHistoryListClick(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const deleteId = target.getAttribute("data-delete-id");
  if (deleteId) {
    const ok = await uiConfirm({
      title: t("history.deleteTitle"),
      message: t("history.deleteMessage"),
      okLabel: t("common.delete"),
      tone: "danger",
    });
    if (!ok) return;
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
    setSideTab("notes");
    startNoteEditor({ sessionId: noteSession });
    return;
  }
  const openNote = target.getAttribute("data-open-note");
  if (openNote) {
    closeHistory();
    await openNotes();
    setSideTab("notes");
    const note = notesCache.find((n) => n.id === openNote);
    if (note) startNoteEditor(note);
  }
}

async function clearAllHistory() {
  if (!sessionsCache.length && !notesCache.length) return;
  const ok = await uiConfirm({
    title: t("history.clearTitle"),
    message: t("history.clearMessage"),
    okLabel: t("history.clearOk"),
    tone: "danger",
  });
  if (!ok) return;
  await clearSessions();
  await clearNotes();
  localStorage.setItem(STORAGE_LEGACY_STATS, JSON.stringify({ date: todayKey(), sessions: 0, focusMinutes: 0 }));
  await refreshCaches();
  renderHistory();
  scheduleSync();
}

/* -------------------- Auth / sync -------------------- */

function showToast(message, { tone = "info", actionLabel = "", onAction = null, duration = 4200, sticky = false } = {}) {
  if (!els.toastHost || !message) return;
  const el = document.createElement("div");
  el.className = `toast toast-${tone}${actionLabel ? " toast-undo" : ""}`;
  if (actionLabel && typeof onAction === "function") {
    const text = document.createElement("span");
    text.textContent = message;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-secondary btn-compact";
    btn.textContent = actionLabel;
    btn.addEventListener("click", () => {
      el.remove();
      void onAction();
    });
    el.append(text, btn);
  } else {
    el.textContent = message;
  }
  els.toastHost.appendChild(el);
  requestAnimationFrame(() => el.classList.add("is-in"));
  if (sticky) return el;
  setTimeout(() => {
    if (!el.isConnected) return;
    el.classList.remove("is-in");
    el.classList.add("is-out");
    setTimeout(() => el.remove(), 280);
  }, duration);
  return el;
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
  if (!navigator.onLine) return { short: t("sync.offline"), long: t("sync.offline") };
  if (syncing) return { short: t("sync.syncing"), long: t("sync.syncingLong") };
  const sync = loadSyncState();
  if (sync.lastError) return { short: t("sync.error"), long: t("sync.fail", { error: sync.lastError }) };
  if (sync.lastSyncAt) {
    return {
      short: t("sync.ok"),
      long: `${t("sync.ok")} · ${formatDateTime(sync.lastSyncAt)}`,
    };
  }
  return { short: t("sync.online"), long: t("sync.online") };
}

function applyAvatar(imgEl, initialsEl, display) {
  const showInitials = () => {
    imgEl.removeAttribute("src");
    imgEl.hidden = true;
    initialsEl.hidden = false;
    initialsEl.textContent = display.initials || "?";
  };
  if (display.avatar) {
    imgEl.referrerPolicy = "no-referrer";
    imgEl.decoding = "async";
    imgEl.onerror = () => showInitials();
    imgEl.onload = () => {
      imgEl.hidden = false;
      initialsEl.hidden = true;
    };
    imgEl.src = display.avatar;
    imgEl.hidden = false;
    initialsEl.hidden = true;
  } else {
    showInitials();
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
    btn.title = t("common.comingSoon");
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

  const signedIn = Boolean(currentUser);
  document.documentElement.dataset.authReady = "1";
  document.documentElement.dataset.authState = signedIn ? "in" : "out";
  document.querySelectorAll(".auth-when-in").forEach((el) => {
    el.hidden = !signedIn;
  });
  document.querySelectorAll(".auth-when-out").forEach((el) => {
    el.hidden = signedIn;
  });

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
  els.accountChipName.textContent = display.name || display.email || t("account.default");
  els.accountChipSync.textContent = sync.short;
  els.accountChipSync.dataset.state = sync.short;
  applyAvatar(els.accountChipImg, els.accountChipAvatar, display);

  els.accountMenuName.textContent = display.name || t("account.user");
  els.accountMenuEmail.textContent = display.email || "";
  els.accountMenuSync.textContent = sync.long;
  els.accountMenuSync.dataset.state = sync.short;
  applyAvatar(els.accountMenuImg, els.accountMenuInitials, display);

  els.syncStatus.textContent = syncing ? t("sync.syncingLong") : "";
}

function showAuthView(view) {
  els.authMainView.hidden = view !== "main";
  els.authMagicView.hidden = view !== "magic";
  els.authForgotView.hidden = view !== "forgot";
  els.authRecoveryView.hidden = view !== "recovery";
  if (view === "main") {
    els.authLead.textContent = t("auth.leadGuest");
  } else if (view === "recovery") {
    els.authLead.textContent = t("auth.leadReset");
  }
}

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === "signup";
  els.authTabSignin.classList.toggle("is-active", !signup);
  els.authTabSignup.classList.toggle("is-active", signup);
  els.authTabSignin.setAttribute("aria-selected", String(!signup));
  els.authTabSignup.setAttribute("aria-selected", String(signup));
  els.authSubmit.textContent = signup ? t("auth.submitSignup") : t("auth.submitLogin");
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
  button.textContent = show ? t("auth.hide") : t("auth.show");
  button.setAttribute("aria-label", show ? t("auth.hidePassword") : t("auth.showPassword"));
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
    const localCount = sessionsCache.length + notesCache.length + timersCache.length;
    if (localCount > 0) {
      const ok = await uiConfirm({
        title: t("sync.uploadTitle"),
        message: t("sync.uploadMessage", {
          sessions: sessionsCache.length,
          notes: notesCache.length,
          timers: timersCache.length,
        }),
        okLabel: t("sync.uploadOk"),
      });
      markUploadOffered();
      if (ok) {
        await uploadAllLocal({ settings: { ...settings, _updatedAt: settingsUpdatedAt } });
      }
    } else {
      markUploadOffered();
    }
  }
  refreshGcalTokenFromSession().catch(() => {});
  syncGcalConnectionStatus().then(() => updateGcalChrome()).catch(() => {});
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
  if (!els.notesPanel.hidden) {
    renderNotesList();
    renderTimersList();
  }
  if (els.agendaPanel && !els.agendaPanel.hidden) renderAgenda().catch(() => {});
  renderAccount();
  if (!result.ok && result.code !== "SIGNED_OUT") {
    els.syncStatus.textContent = t("sync.fail", { error: result.error });
    showToast(t("sync.fail", { error: result.error }), { tone: "error" });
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
  if (open) editalPanelApi?.close();
  els.notesPanel.hidden = !open;
  els.notesOpen.setAttribute("aria-expanded", String(open));
  els.appLayout?.classList.toggle("notes-open", open);
  document.body.classList.toggle("notes-drawer-open", open && isMobileNotesDrawer());
  document.body.classList.toggle("notes-split-wide", open);
  // Notas is a primary view — never treat as modal dialog over the chrome.
  els.notesPanel.setAttribute("role", "region");
  els.notesPanel.removeAttribute("aria-modal");
  if (open) {
    closeAgenda();
    syncChromeNav(sideTab === "documents" ? "documentos" : sideTab === "timers" ? "materias" : "notas");
  } else {
    setEditorFocus(false);
    syncChromeNav(getActivePrimaryView());
  }
  syncOverlay();
  persistNotesOpen(open);
  syncEditorChrome();
  if (focusClose && !open) els.notesOpen.focus();
}

function isEditorSurfaceOpen() {
  const noteOpen = Boolean(els.noteEditor && !els.noteEditor.hidden);
  const docOpen = Boolean(els.documentEditor && !els.documentEditor.hidden);
  return noteOpen || docOpen;
}

function syncEditorChrome() {
  const active = !els.notesPanel?.hidden && isEditorSurfaceOpen();
  document.body.classList.toggle("editor-active", active);
  const listsOpen = document.body.classList.contains("lists-drawer-open");
  const metaOpen = document.body.classList.contains("meta-drawer-open");
  const focusOn = document.body.classList.contains("editor-focus");
  if (els.notesListsToggle) {
    els.notesListsToggle.setAttribute("aria-pressed", String(listsOpen));
    els.notesListsToggle.hidden = !active;
  }
  if (els.noteNewHeader) {
    els.noteNewHeader.hidden = !(active && sideTab === "notes");
  }
  if (els.documentNewHeader) {
    els.documentNewHeader.hidden = !(active && sideTab === "documents");
  }
  if (els.notesMetaToggle) {
    els.notesMetaToggle.setAttribute("aria-pressed", String(metaOpen));
    els.notesMetaToggle.hidden = !active;
  }
  if (els.editorFocusToggle) {
    els.editorFocusToggle.setAttribute("aria-pressed", String(focusOn));
    els.editorFocusToggle.hidden = !active;
  }
  const docsEditorOpen = Boolean(active && sideTab === "documents" && els.documentEditor && !els.documentEditor.hidden);
  if (els.notesShortcutsHelp) els.notesShortcutsHelp.hidden = !active || docsEditorOpen;
  if (els.documentHelpMenu) {
    els.documentHelpMenu.hidden = !docsEditorOpen;
    if (!docsEditorOpen) els.documentHelpMenu.open = false;
  }
  if (!docsEditorOpen && els.documentHelpPopover) {
    els.documentHelpPopover.hidden = true;
    els.documentHelp?.setAttribute("aria-expanded", "false");
  }
  const noteMeta = els.noteMetaDrawer;
  const docMeta = els.documentMetaDrawer;
  if (noteMeta) noteMeta.hidden = !(metaOpen && els.noteEditor && !els.noteEditor.hidden);
  if (docMeta) docMeta.hidden = !(metaOpen && els.documentEditor && !els.documentEditor.hidden);
  if (els.editorFocusExit) els.editorFocusExit.hidden = !focusOn;
}

function setListsDrawer(on) {
  document.body.classList.toggle("lists-drawer-open", Boolean(on));
  try {
    localStorage.setItem(STORAGE_LISTS_DRAWER, on ? "1" : "0");
  } catch {
    /* ignore */
  }
  syncEditorChrome();
}

function setMetaDrawer(on) {
  document.body.classList.toggle("meta-drawer-open", Boolean(on));
  try {
    localStorage.setItem(STORAGE_META_DRAWER, on ? "1" : "0");
  } catch {
    /* ignore */
  }
  syncEditorChrome();
}

function setEditorFocus(on) {
  const next = Boolean(on) && !els.notesPanel?.hidden && isEditorSurfaceOpen();
  document.body.classList.toggle("editor-focus", next);
  try {
    localStorage.setItem(STORAGE_EDITOR_FOCUS, next ? "1" : "0");
  } catch {
    /* ignore */
  }
  if (next) {
    setListsDrawer(false);
    setMetaDrawer(false);
    if (els.noteEditorHint) els.noteEditorHint.hidden = true;
  }
  syncEditorChrome();
  if (next) {
    const readingNote = noteReadingMode && els.noteReadPreview && !els.noteReadPreview.hidden;
    const readingDoc = els.documentPreviewBody && !els.documentPreviewBody.hidden && els.documentEditor && !els.documentEditor.hidden;
    const mount = readingNote
      ? els.noteReadPreview
      : readingDoc
        ? els.documentPreviewBody
        : els.noteEditor && !els.noteEditor.hidden
          ? els.noteEditorMount?.querySelector?.(".ProseMirror") || els.noteEditorMount
          : els.documentEditorMount?.querySelector?.(".ProseMirror") || els.documentEditorMount;
    mount?.focus?.();
  }
  requestAnimationFrame(() => {
    bindReaderScrollports();
    syncAllReaderFades();
  });
}

function toggleEditorFocus() {
  setEditorFocus(!document.body.classList.contains("editor-focus"));
}

async function openNotes({ preferActiveTimer = false } = {}) {
  await flushStageNoteAutosave({ force: true });
  await refreshCaches();
  if (!els.noteEditor || els.noteEditor.hidden) hideNoteEditor();
  if (preferActiveTimer && activeTimerId) {
    persistNotesTimerFilter("__active__");
  }
  if (settings.latex) await ensureKatexReady();
  renderTimersList();
  renderNotesList();
  updateNoteEditorHint();
  sideTab = "notes";
  applyNotesOpen(true);
  setSideTab("notes");
  syncChromeNav("notas");
}

async function openDocuments() {
  await refreshCaches();
  await hideNoteEditor();
  if (els.documentEditor) els.documentEditor.hidden = true;
  setDocumentsEditing(false);
  if (settings.latex) await ensureKatexReady();
  renderDocumentsList();
  sideTab = "documents";
  applyNotesOpen(true);
  setSideTab("documents");
  syncChromeNav("documentos");
}

function setSideTab(tab) {
  sideTab = tab === "timers" ? "timers" : tab === "documents" ? "documents" : "notes";
  const timers = sideTab === "timers";
  const docs = sideTab === "documents";
  const notes = sideTab === "notes";
  els.tabTimers?.classList.toggle("is-active", timers);
  els.tabNotes?.classList.toggle("is-active", notes);
  els.tabDocuments?.classList.toggle("is-active", docs);
  els.tabTimers?.setAttribute("aria-selected", String(timers));
  els.tabNotes?.setAttribute("aria-selected", String(notes));
  els.tabDocuments?.setAttribute("aria-selected", String(docs));
  if (els.timersPane) els.timersPane.hidden = !timers;
  if (els.notesPane) els.notesPane.hidden = !notes;
  if (els.documentsPane) els.documentsPane.hidden = !docs;
  const title = document.getElementById("side-panel-title");
  if (title) title.textContent = docs ? t("docs.title") : t("notes.title");
  if (docs) {
    void hideNoteEditor();
    renderDocumentsList();
  }
  if (!els.notesPanel?.hidden) {
    syncChromeNav(docs ? "documentos" : timers ? "materias" : "notas");
  }
}

async function closeNotes() {
  applyNotesOpen(false, { focusClose: true });
  await hideNoteEditor();
  await hideDocumentEditor();
  await flushStageNoteAutosave({ force: true });
  syncChromeNav(getActivePrimaryView());
}

async function toggleNotes() {
  if (els.notesPanel.hidden) {
    await openNotes();
    return;
  }
  if (sideTab !== "notes") {
    await openNotes();
    return;
  }
  closeNotes();
}

function setNotesEditing(on) {
  document.body.classList.toggle("notes-editing", Boolean(on));
  if (els.notesEditorBack) els.notesEditorBack.hidden = !on || !isMobileNotesDrawer();
}

async function hideNoteEditor() {
  try {
    await flushNoteAutosave({ force: true });
  } catch (err) {
    console.error(err);
  }
  if (documentEditorMounted) {
    syncDocumentBodyFromEditor();
    documentEditorMounted = false;
  }
  destroyNotesEditor();
  if (els.noteRawMarkdown) {
    els.noteRawMarkdown.value = "";
    els.noteRawMarkdown.hidden = true;
  }
  if (els.noteEditorMount) els.noteEditorMount.hidden = false;
  if (els.noteReadPreview) {
    els.noteReadPreview.hidden = true;
    els.noteReadPreview.innerHTML = "";
  }
  noteReadingMode = false;
  if (els.noteRawToggle) {
    els.noteRawToggle.setAttribute("aria-pressed", "false");
    const icon = els.noteRawToggle.querySelector("svg");
    if (!icon) els.noteRawToggle.textContent = t("notes.markdown");
  }
  els.noteEditor.hidden = true;
  noteDraft = { id: null, links: [] };
  noteBaseline = null;
  noteDirty = false;
  els.noteDelete.hidden = true;
  setNotesEditing(false);
  setSaveStatus("saved");
  if (!isEditorSurfaceOpen()) setEditorFocus(false);
  syncEditorChrome();
}

function fillNoteSessionOptions(selectedId = "") {
  const items = [{ value: "", label: t("notes.noneOption") }];
  for (const session of sessionsCache.slice(0, 80)) {
    items.push({
      value: session.id,
      label: `${typeLabel(session.type)} · ${formatClock(session.start)} · ${session.label || statusLabel(session.status)}`,
    });
  }
  if (lastLoggedSessionId && !sessionsCache.some((s) => s.id === lastLoggedSessionId)) {
    items.push({ value: lastLoggedSessionId, label: t("notes.currentSession") });
  }
  syncNeuMenu(els.noteSession, els.noteSessionBtn, els.noteSessionMenu, items, selectedId || "");
}

function fillNoteTimerOptions(selectedId = "") {
  if (!els.noteTimer) return;
  const items = [{ value: "", label: t("notes.activeOption") }];
  for (const timer of timersCache) {
    items.push({
      value: timer.id,
      label: timer.subject ? `${localizedUserLabel(timer.name)} · ${localizedUserLabel(timer.subject)}` : localizedUserLabel(timer.name),
    });
  }
  syncNeuMenu(els.noteTimer, els.noteTimerBtn, els.noteTimerMenu, items, selectedId || "");
}

function renderNoteLinksEditor() {
  if (!noteDraft.links.length) {
    els.noteLinksList.innerHTML = `<p class="history-hint">${escapeHtml(t("notes.noLinks"))}</p>`;
    return;
  }
  els.noteLinksList.innerHTML = noteDraft.links
    .map(
      (link, index) => `
      <div class="note-link-row">
        <a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.title)}</a>
        <button type="button" class="btn btn-ghost btn-compact" data-remove-link="${index}">${escapeHtml(t("notes.removeLink"))}</button>
      </div>`
    )
    .join("");
}

const AUTOSAVE_MS = 2000;
let noteAutosaveTimer = null;
let noteBaseline = null;
let noteDirty = false;
/** @type {'idle'|'saving'|'saved'|'offline'} */
let saveStatus = "idle";
const lastLocalSaveAt = new Map();

function setSaveStatus(status) {
  saveStatus = status;
  const el = document.getElementById("note-save-status") || document.getElementById("document-save-status");
  const label =
    status === "saving"
      ? t("save.saving")
      : status === "offline"
        ? t("save.offline")
        : status === "saved"
          ? t("save.saved")
          : "";
  for (const id of ["note-save-status", "document-save-status", "stage-save-status"]) {
    const node = document.getElementById(id);
    if (!node) continue;
    node.hidden = !label;
    node.textContent = label;
    node.dataset.status = status;
  }
}

function noteHasPersistableContent(record) {
  const body = String(record?.body || "").trim();
  const title = String(record?.title || "").trim();
  const links = Array.isArray(record?.links) ? record.links.length : 0;
  const titled = title && title !== t("notes.untitled") && title !== t("docs.untitled");
  return Boolean(body || links || titled);
}

function buildNoteRecordFromEditor(overrides = {}) {
  const now = nowIso();
  const id = noteDraft.id || createId();
  noteDraft.id = id;
  const existing = notesCache.find((n) => n.id === id);
  const title =
    (els.noteTitle?.value || "").trim() ||
    existing?.title ||
    t("notes.untitled");
  return {
    id,
    sessionId: els.noteSession?.value || null,
    timerId: els.noteTimer?.value || activeTimerId || null,
    topicId: els.noteTopic?.value || null,
    title,
    body: getMarkdown() || els.noteRawMarkdown?.value || "",
    links: normalizeLinks(noteDraft.links || []),
    pinned: Boolean(els.notePinned?.checked),
    sortOrder: Number(existing?.sortOrder) || 0,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: null,
    ...overrides,
  };
}

function upsertOptimisticNote(record) {
  const idx = notesCache.findIndex((n) => n.id === record.id);
  if (idx >= 0) notesCache[idx] = { ...notesCache[idx], ...record };
  else notesCache = [record, ...notesCache];
  renderNotesList();
}

function scheduleNoteAutosave() {
  noteDirty = true;
  if (!noteDraft.id) noteDraft.id = createId();
  setSaveStatus(navigator.onLine ? "saving" : "offline");
  if (noteAutosaveTimer) clearTimeout(noteAutosaveTimer);
  noteAutosaveTimer = setTimeout(() => {
    void flushNoteAutosave({ force: true });
  }, AUTOSAVE_MS);
}

async function putNoteWithConflictGuard(record) {
  let existing = null;
  try {
    existing = await getNote(record.id);
  } catch {
    existing = null;
  }
  const last = lastLocalSaveAt.get(record.id) || "";
  if (
    existing &&
    existing.body != null &&
    String(existing.body) !== String(record.body || "") &&
    String(existing.updatedAt || "") > String(last) &&
    String(existing.updatedAt || "") > String(record.updatedAt || "")
  ) {
    const copy = {
      ...existing,
      id: createId(),
      title: `${existing.title || t("notes.untitled")} (${t("save.copySuffix")})`,
      updatedAt: nowIso(),
      createdAt: nowIso(),
      deletedAt: null,
    };
    await putNote(copy);
    upsertOptimisticNote(copy);
  }
  const saved = await putNote(record);
  lastLocalSaveAt.set(record.id, saved.updatedAt || record.updatedAt);
  return saved;
}

async function flushNoteAutosave({ force = false } = {}) {
  if (noteAutosaveTimer) {
    clearTimeout(noteAutosaveTimer);
    noteAutosaveTimer = null;
  }
  if (!force && (!els.noteEditor || els.noteEditor.hidden)) return null;
  if (!els.noteEditor) return null;
  // Capture markdown BEFORE any destroy/hide.
  const record = buildNoteRecordFromEditor();
  if (!noteHasPersistableContent(record) && !notesCache.some((n) => n.id === record.id && noteHasPersistableContent(n))) {
    noteDirty = false;
    return null;
  }
  setSaveStatus("saving");
  upsertOptimisticNote(record);
  try {
    await putNoteWithConflictGuard(record);
    scheduleSync();
    noteDirty = false;
    noteBaseline = {
      title: record.title,
      body: record.body,
      links: normalizeLinks(record.links || []),
      pinned: Boolean(record.pinned),
      sessionId: record.sessionId || "",
      timerId: record.timerId || "",
    };
    setSaveStatus(navigator.onLine ? "saved" : "offline");
    return record;
  } catch (err) {
    console.error(err);
    setSaveStatus("offline");
    throw err;
  }
}

let noteReadingMode = false;

const READER_SCROLL_SELECTOR = [
  "#note-read-preview",
  "#document-preview-body",
  "#note-editor-mount .ProseMirror",
  "#document-editor-mount .ProseMirror",
  "#note-raw-markdown",
  "#stage-run-note-body",
  "#stage-run-note-editor",
].join(", ");

function readerScrollports() {
  return [...document.querySelectorAll(READER_SCROLL_SELECTOR)];
}

function syncReaderFade(el) {
  if (!(el instanceof HTMLElement) || el.hidden) return;
  const max = el.scrollHeight - el.clientHeight;
  const canScroll = max > 2;
  el.classList.toggle("has-fade-top", canScroll && el.scrollTop > 2);
  el.classList.toggle("has-fade-bottom", canScroll && el.scrollTop < max - 2);
}

function syncAllReaderFades() {
  for (const el of readerScrollports()) syncReaderFade(el);
}

function onReaderScrollKeydown(event) {
  const el = event.currentTarget;
  if (!(el instanceof HTMLElement)) return;
  if (el.isContentEditable || el.tagName === "TEXTAREA") return;
  const page = Math.max(48, el.clientHeight - 28);
  let next = null;
  if (event.key === "ArrowDown") next = el.scrollTop + 40;
  else if (event.key === "ArrowUp") next = el.scrollTop - 40;
  else if (event.key === "PageDown") next = el.scrollTop + page;
  else if (event.key === "PageUp") next = el.scrollTop - page;
  else if (event.key === " " || event.key === "Spacebar") next = el.scrollTop + (event.shiftKey ? -page : page);
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = el.scrollHeight;
  else return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  el.scrollTop = next;
  syncReaderFade(el);
}

function bindReaderScrollports() {
  for (const el of readerScrollports()) {
    if (!(el instanceof HTMLElement) || el.dataset.readerScrollBound === "1") continue;
    el.dataset.readerScrollBound = "1";
    if (!el.hasAttribute("tabindex") && !el.isContentEditable && el.tagName !== "TEXTAREA") {
      el.tabIndex = 0;
    }
    el.addEventListener("keydown", onReaderScrollKeydown);
    syncReaderFade(el);
  }
}

async function setNoteReadingMode(on) {
  noteReadingMode = Boolean(on);
  if (!els.noteReadPreview) return;
  if (noteReadingMode) {
    const md = getMarkdown() || els.noteRawMarkdown?.value || "";
    els.noteReadPreview.innerHTML = renderNoteMarkdown(md);
    els.noteReadPreview.hidden = false;
    if (els.noteEditorMount) els.noteEditorMount.hidden = true;
    if (els.noteToolbar) els.noteToolbar.hidden = true;
    setNotesEditorEditable(false);
    void hydrateImagesIn(els.noteReadPreview);
    els.noteReadPreview.scrollTop = 0;
    bindReaderScrollports();
    syncReaderFade(els.noteReadPreview);
  } else {
    els.noteReadPreview.hidden = true;
    if (els.noteEditorMount) els.noteEditorMount.hidden = false;
    if (els.noteToolbar) els.noteToolbar.hidden = false;
    setNotesEditorEditable(true);
  }
}

async function startNoteEditor(note = {}, { reading = false } = {}) {
  await flushNoteAutosave({ force: true });
  unmountDocumentEditor();
  setSideTab("notes");
  noteDraft = {
    id: note.id || null,
    links: normalizeLinks(note.links || []),
  };
  noteBaseline = {
    title: note.title || "",
    body: note.body || "",
    links: normalizeLinks(note.links || []),
    pinned: Boolean(note.pinned),
    sessionId: note.sessionId || "",
    timerId: note.timerId || "",
  };
  noteDirty = false;
  els.noteEditor.hidden = false;
  setNotesEditing(true);
  syncEditorChrome();
  els.noteTitle.value = note.title || "";
  els.notePinned.checked = Boolean(note.pinned);
  const sessionSelected = note.sessionId || (!note.id ? lastLoggedSessionId || "" : "") || "";
  fillNoteSessionOptions(sessionSelected);
  fillNoteTimerOptions(note.timerId || "");
  void fillTopicSelect(els.noteTopic, note.topicId || "");
  els.noteDelete.hidden = !note.id;
  renderNoteLinksEditor();
  els.noteRawMarkdown.hidden = true;
  els.noteEditorMount.hidden = false;
  els.noteRawToggle.setAttribute("aria-pressed", "false");
  updateNoteEditorHint();
  if (note.id) {
    upsertOptimisticNote(
      buildNoteRecordFromEditor({
        title: note.title || t("notes.untitled"),
        body: note.body || "",
        timerId: note.timerId || activeTimerId || null,
        sessionId: note.sessionId || sessionSelected || null,
        pinned: Boolean(note.pinned),
      })
    );
  }
  if (settings.latex) await ensureKatexReady();
  try {
    await mountNotesEditor({
      element: els.noteEditorMount,
      toolbar: els.noteToolbar,
      rawToggle: els.noteRawToggle,
      rawArea: els.noteRawMarkdown,
      initialMarkdown: note.body || "",
      enableMath: Boolean(settings.latex),
      statusEl: els.noteImageStatus,
      onChange: () => scheduleNoteAutosave(),
    });
    bindReaderScrollports();
    syncAllReaderFades();
  } catch (err) {
    console.error(err);
    showToast(t("notes.editorFail"), { tone: "error" });
    els.noteRawMarkdown.value = note.body || "";
    els.noteRawMarkdown.hidden = false;
    els.noteEditorMount.hidden = true;
  }
  setSaveStatus("saved");
  await setNoteReadingMode(Boolean(reading));
  if (reading) {
    els.noteReadPreview?.focus?.();
    return;
  }
  const prose = els.noteEditorMount?.querySelector?.(".ProseMirror");
  (prose || els.noteTitle)?.focus?.();
}

function persistNotesTimerFilter(value) {
  notesTimerFilter = value || "";
  try {
    if (notesTimerFilter) localStorage.setItem(STORAGE_NOTES_TIMER_FILTER, notesTimerFilter);
    else localStorage.removeItem(STORAGE_NOTES_TIMER_FILTER);
  } catch {
    /* ignore */
  }
}

function notesFilterLabelFor(value) {
  if (!value) return t("notes.filter.all");
  if (value === "__active__") return t("notes.filter.active");
  if (value === "__none__") return t("notes.filter.none");
  const timer = timersCache.find((x) => x.id === value);
  if (!timer) return t("notes.filter.all");
  return timer.subject ? `${localizedUserLabel(timer.name)} · ${localizedUserLabel(timer.subject)}` : localizedUserLabel(timer.name);
}

function fillNotesTimerFilterOptions() {
  if (!els.notesTimerFilter) return;
  const current = notesTimerFilter;
  els.notesTimerFilter.value = current || "";
  if (els.notesTimerFilterBtn) {
    els.notesTimerFilterBtn.textContent = notesFilterLabelFor(current);
    els.notesTimerFilterBtn.setAttribute("aria-expanded", "false");
  }
  if (!els.notesTimerFilterMenu) return;
  const items = [
    { value: "", label: t("notes.filter.all") },
    { value: "__active__", label: t("notes.filter.active") },
    { value: "__none__", label: t("notes.filter.none") },
    ...timersCache
      .filter((x) => !x.archived && !x.deletedAt)
      .map((timer) => ({
        value: timer.id,
        label: timer.subject ? `${localizedUserLabel(timer.name)} · ${localizedUserLabel(timer.subject)}` : localizedUserLabel(timer.name),
      })),
  ];
  els.notesTimerFilterMenu.innerHTML = items
    .map(
      (item) =>
        `<li role="option"><button type="button" data-filter-value="${escapeHtml(item.value)}" aria-selected="${item.value === (current || "") ? "true" : "false"}">${escapeHtml(item.label)}</button></li>`
    )
    .join("");
  els.notesTimerFilterMenu.hidden = true;
}

function resolvedNotesFilterTimerId() {
  if (notesTimerFilter === "__active__") return activeTimerId || null;
  if (notesTimerFilter === "__none__") return "__none__";
  return notesTimerFilter || null;
}

function currentFilteredNotes() {
  const q = els.notesSearch?.value || "";
  return filterNotes(notesCache, { q, timerId: resolvedNotesFilterTimerId() });
}

function renderNotesList() {
  fillNotesTimerFilterOptions();
  const q = els.notesSearch?.value?.trim() || "";
  const rows = currentFilteredNotes();
  if (!rows.length) {
    els.notesList.innerHTML = `<p class="history-empty">${escapeHtml(q || notesTimerFilter ? t("notes.emptyFilter") : t("notes.empty"))}</p>`;
    return;
  }
  const groups = groupNotesByTimer(rows, timersCache);
  els.notesList.innerHTML = groups
    .map((group) => {
      const cards = group.notes
        .map((n) => {
          const snippet = (n.body || "").slice(0, 160);
          const pin = n.pinned ? `<span class="entry-status" data-status="concluida">${escapeHtml(t("notes.pinned"))}</span>` : "";
          return `
        <article class="note-card" data-note-id="${escapeHtml(n.id)}" data-timer-id="${escapeHtml(n.timerId || "")}" tabindex="0">
          ${ctxMenuTriggerButton(t("ctx.more"))}
          <header>
            <h3>${escapeHtml(n.title || t("notes.untitled"))}</h3>
            ${pin}
          </header>
          <div class="markdown-body note-snippet">${renderNoteMarkdown(snippet)}</div>
          <div class="import-actions">
            <button type="button" class="btn btn-secondary btn-compact" data-edit-note="${n.id}">${escapeHtml(t("notes.edit"))}</button>
            <button type="button" class="btn btn-ghost btn-compact" data-pdf-note="${n.id}">PDF</button>
          </div>
        </article>`;
        })
        .join("");
      return `
      <section class="notes-group" data-notes-group="${escapeHtml(group.key)}">
        <header class="notes-group-head">
          <span class="notes-group-swatch" style="--swatch:${escapeHtml(group.color)}" aria-hidden="true"></span>
          <h3>${escapeHtml(group.label)}</h3>
          <span class="notes-group-count">${group.notes.length}</span>
        </header>
        <div class="notes-group-list">${cards}</div>
      </section>`;
    })
    .join("");
  void hydrateImagesIn(els.notesList);
}

function updateNoteEditorHint() {
  if (!els.noteEditorHint) return;
  const shortcut = latexShortcutLabel() === "Cmd+Enter" ? t("latex.shortcutMac") : t("latex.shortcut");
  const latexHint = settings.latex ? t("notes.hintLatex", { shortcut }) : "";
  els.noteEditorHint.textContent = `${t("notes.hint")}${t("notes.hintImages")}${latexHint}`;
}

async function exportNotesAsPdf(notes, title) {
  await ensureKatexReady();
  const list = notes || [];
  if (!list.length) {
    showToast(t("toast.noNotes"), { tone: "warn" });
    return;
  }
  const html = await notesToPrintHtml(list, {
    timers: timersCache,
    renderMarkdown: (src) => renderNoteMarkdownForPrint(src),
    title: title || t("notes.exportTitle"),
    theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
  });
  const win = openPrintHtml(html);
  if (!win) {
    showToast(t("toast.allowPopups"), { tone: "warn" });
  }
}

async function saveNote(event) {
  event.preventDefault();
  const title = els.noteTitle.value.trim();
  if (!title) return;
  const now = nowIso();
  const timerId = els.noteTimer?.value || activeTimerId || null;
  const record = {
    id: noteDraft.id || createId(),
    sessionId: els.noteSession.value || null,
    timerId,
    topicId: els.noteTopic?.value || null,
    title,
    body: getMarkdown() || els.noteRawMarkdown.value || "",
    links: normalizeLinks(noteDraft.links),
    pinned: els.notePinned.checked,
    sortOrder: Number(notesCache.find((n) => n.id === noteDraft.id)?.sortOrder) || 0,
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
  await deleteNoteWithUndo(noteDraft.id);
}

/* -------------------- Documents (Phase C) -------------------- */

let documentsTimerFilter = "";

function setDocumentsEditing(on) {
  document.body.classList.toggle("docs-editing", Boolean(on));
  if (els.documentsEditorBack) els.documentsEditorBack.hidden = !on || !isMobileNotesDrawer();
}

async function hideDocumentEditor() {
  try {
    await flushDocumentAutosave({ force: true });
  } catch (err) {
    console.error(err);
  }
  unmountDocumentEditor();
  if (els.documentEditor) els.documentEditor.hidden = true;
  if (els.documentsEditorEmpty) els.documentsEditorEmpty.hidden = false;
  documentDraft = { id: null, annotations: [] };
  setDocumentsEditing(false);
  if (els.documentDelete) els.documentDelete.hidden = true;
  if (els.wikiSuggest) els.wikiSuggest.hidden = true;
  if (els.documentHelpPopover) els.documentHelpPopover.hidden = true;
  if (!isEditorSurfaceOpen()) setEditorFocus(false);
  syncEditorChrome();
}

function fillDocumentTimerOptions(selectedId = "") {
  if (!els.documentTimer) return;
  const items = [{ value: "", label: t("common.none") }];
  for (const timer of timersCache.filter((x) => !x.archived && !x.deletedAt)) {
    items.push({
      value: timer.id,
      label: timer.subject ? `${localizedUserLabel(timer.name)} · ${localizedUserLabel(timer.subject)}` : localizedUserLabel(timer.name),
    });
  }
  syncNeuMenu(els.documentTimer, els.documentTimerBtn, els.documentTimerMenu, items, selectedId || "");
}

function docsFilterLabelFor(value) {
  if (!value) return t("docs.filter.all");
  if (value === "__none__") return t("notes.filter.none");
  const timer = timersCache.find((x) => x.id === value);
  if (!timer) return t("docs.filter.all");
  return timer.subject ? `${localizedUserLabel(timer.name)} · ${localizedUserLabel(timer.subject)}` : localizedUserLabel(timer.name);
}

function fillDocumentsTimerFilterOptions() {
  if (!els.documentsTimerFilter) return;
  const current = documentsTimerFilter;
  els.documentsTimerFilter.value = current || "";
  if (els.documentsTimerFilterBtn) {
    els.documentsTimerFilterBtn.textContent = docsFilterLabelFor(current);
    els.documentsTimerFilterBtn.setAttribute("aria-expanded", "false");
  }
  if (!els.documentsTimerFilterMenu) return;
  const items = [
    { value: "", label: t("docs.filter.all") },
    { value: "__none__", label: t("notes.filter.none") },
    ...timersCache
      .filter((x) => !x.archived && !x.deletedAt)
      .map((timer) => ({
        value: timer.id,
        label: timer.subject ? `${localizedUserLabel(timer.name)} · ${localizedUserLabel(timer.subject)}` : localizedUserLabel(timer.name),
      })),
  ];
  els.documentsTimerFilterMenu.innerHTML = items
    .map(
      (item) =>
        `<li role="option"><button type="button" data-docs-filter-value="${escapeHtml(item.value)}" aria-selected="${item.value === (current || "") ? "true" : "false"}">${escapeHtml(item.label)}</button></li>`
    )
    .join("");
  els.documentsTimerFilterMenu.hidden = true;
}

function currentFilteredDocuments() {
  const q = String(els.documentsSearch?.value || "")
    .trim()
    .toLowerCase();
  let rows = documentsCache.slice();
  if (documentsTimerFilter === "__none__") rows = rows.filter((d) => !d.timerId);
  else if (documentsTimerFilter) rows = rows.filter((d) => d.timerId === documentsTimerFilter);
  if (q) {
    rows = rows.filter(
      (d) =>
        String(d.title || "")
          .toLowerCase()
          .includes(q) ||
        String(d.body || "")
          .toLowerCase()
          .includes(q)
    );
  }
  return rows;
}

function renderDocumentBacklinks(doc) {
  if (!els.documentBacklinks || !els.documentBacklinksList) return;
  if (!doc?.id) {
    els.documentBacklinks.hidden = false;
    els.documentBacklinksList.innerHTML = `<li class="history-hint">${escapeHtml(t("docs.noBacklinks"))}</li>`;
    return;
  }
  const index = buildBacklinkIndex(notesCache, documentsCache);
  const rows = listBacklinksFor(index, { ...doc, kind: "document" });
  if (!rows.length) {
    els.documentBacklinks.hidden = false;
    els.documentBacklinksList.innerHTML = `<li class="history-hint">${escapeHtml(t("docs.noBacklinks"))}</li>`;
    return;
  }
  els.documentBacklinks.hidden = false;
  els.documentBacklinksList.innerHTML = rows
    .map((r) => {
      const kind = r.from.kind || "note";
      return `<li><button type="button" class="linkish" data-open-wiki="${kind}:${r.from.id}">${escapeHtml(r.from.title || t("notes.untitled"))}</button> <span class="entry-meta">${kind === "document" ? escapeHtml(t("docs.kindDocument")) : escapeHtml(t("docs.kindNote"))}</span></li>`;
    })
    .join("");
}

function renderDocumentAnnotations() {
  if (!els.documentAnnotations) return;
  const list = documentDraft.annotations || [];
  if (!list.length) {
    els.documentAnnotations.innerHTML = `<p class="history-hint">${escapeHtml(t("docs.noAnnotations"))}</p>`;
    return;
  }
  els.documentAnnotations.innerHTML = `
    <strong>${escapeHtml(t("docs.annotations"))}</strong>
    <ul class="document-annotation-list">
      ${list
        .map(
          (a) => `<li>
            <code>^${escapeHtml(a.id)}</code>
            <span>${escapeHtml(a.quote || "").slice(0, 120)}</span>
            ${a.body ? `<em>${escapeHtml(a.body)}</em>` : ""}
          </li>`
        )
        .join("")}
    </ul>`;
}

let documentViewMode = "read";
let documentEditorMounted = false;

function currentDocumentMarkdown() {
  if (documentEditorMounted && getNotesEditor()) return getMarkdown() || "";
  return els.documentBody?.value || "";
}

function syncDocumentBodyFromEditor() {
  if (!els.documentBody) return;
  if (documentEditorMounted && getNotesEditor()) {
    els.documentBody.value = getMarkdown() || "";
  }
}

function updateDocumentEditorHint() {
  if (!els.documentEditorHint) return;
  const shortcut = latexShortcutLabel() === "Cmd+Enter" ? t("latex.shortcutMac") : t("latex.shortcut");
  const latexHint = settings.latex ? t("notes.hintLatex", { shortcut }) : "";
  els.documentEditorHint.textContent = `${t("notes.hint")}${t("notes.hintImages")}${latexHint}`;
}

function updateDocumentPreview() {
  if (!els.documentPreviewBody) return;
  const body = currentDocumentMarkdown();
  els.documentPreviewBody.innerHTML = renderNoteMarkdown(body);
  void hydrateImagesIn(els.documentPreviewBody);
  bindReaderScrollports();
  syncReaderFade(els.documentPreviewBody);
}

function unmountDocumentEditor() {
  if (documentEditorMounted) {
    syncDocumentBodyFromEditor();
    destroyNotesEditor();
    documentEditorMounted = false;
  }
  if (els.documentEditorChrome) els.documentEditorChrome.hidden = true;
}

async function mountDocumentEditor() {
  if (!els.documentEditorMount || !els.documentToolbar) {
    if (els.documentBody) els.documentBody.hidden = false;
    return;
  }
  if (settings.latex) await ensureKatexReady();
  try {
    await mountNotesEditor({
      element: els.documentEditorMount,
      toolbar: els.documentToolbar,
      initialMarkdown: els.documentBody?.value || "",
      enableMath: Boolean(settings.latex),
      statusEl: els.documentImageStatus,
      onChange: () => {
        syncDocumentBodyFromEditor();
        updateDocumentPreview();
        scheduleDocumentAutosave();
        maybeShowWikiSuggestFromEditor();
      },
    });
    documentEditorMounted = true;
    if (els.documentEditorChrome) els.documentEditorChrome.hidden = false;
    if (els.documentBody) els.documentBody.hidden = true;
    updateDocumentEditorHint();
    bindReaderScrollports();
    syncAllReaderFades();
  } catch (err) {
    console.error(err);
    documentEditorMounted = false;
    if (els.documentEditorChrome) els.documentEditorChrome.hidden = true;
    if (els.documentBody) els.documentBody.hidden = false;
  }
}

async function setDocumentViewMode(mode) {
  documentViewMode = mode === "edit" ? "edit" : "read";
  const editing = documentViewMode === "edit";
  const readBtn = document.getElementById("document-mode-read");
  const editBtn = document.getElementById("document-mode-edit");
  readBtn?.classList.toggle("is-active", !editing);
  editBtn?.classList.toggle("is-active", editing);
  readBtn?.setAttribute("aria-pressed", String(!editing));
  editBtn?.setAttribute("aria-pressed", String(editing));
  if (els.documentPreviewBody) els.documentPreviewBody.hidden = editing;
  if (editing) {
    await mountDocumentEditor();
  } else {
    unmountDocumentEditor();
    if (els.documentBody) els.documentBody.hidden = true;
    updateDocumentPreview();
  }
}

let documentAutosaveTimer = null;

function buildDocumentRecordFromEditor(overrides = {}) {
  const now = nowIso();
  const id = documentDraft.id || createId();
  documentDraft.id = id;
  const existing = documentsCache.find((d) => d.id === id);
  const title =
    (els.documentTitle?.value || "").trim() ||
    existing?.title ||
    t("docs.untitled");
  return {
    id,
    title,
    body: currentDocumentMarkdown(),
    timerId: els.documentTimer?.value || null,
    topicId: els.documentTopic?.value || null,
    scheduledId: existing?.scheduledId || null,
    sessionId: existing?.sessionId || null,
    filename: existing?.filename || `${title}.md`,
    links: existing?.links || [],
    annotations: documentDraft.annotations || existing?.annotations || [],
    pinned: Boolean(existing?.pinned),
    sortOrder: Number(existing?.sortOrder) || 0,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: null,
    ...overrides,
  };
}

function upsertOptimisticDocument(record) {
  const idx = documentsCache.findIndex((d) => d.id === record.id);
  if (idx >= 0) documentsCache[idx] = { ...documentsCache[idx], ...record };
  else documentsCache = [record, ...documentsCache];
  renderDocumentsList();
}

function scheduleDocumentAutosave() {
  if (documentAutosaveTimer) clearTimeout(documentAutosaveTimer);
  setSaveStatus(navigator.onLine ? "saving" : "offline");
  documentAutosaveTimer = setTimeout(() => {
    void flushDocumentAutosave({ force: true });
  }, AUTOSAVE_MS);
}

async function flushDocumentAutosave({ force = false } = {}) {
  if (documentAutosaveTimer) {
    clearTimeout(documentAutosaveTimer);
    documentAutosaveTimer = null;
  }
  if (!force && (!els.documentEditor || els.documentEditor.hidden)) return null;
  if (!els.documentEditor) return null;
  if (documentEditorMounted) syncDocumentBodyFromEditor();
  const record = buildDocumentRecordFromEditor();
  if (!noteHasPersistableContent(record) && !documentsCache.some((d) => d.id === record.id && noteHasPersistableContent(d))) {
    return null;
  }
  setSaveStatus("saving");
  upsertOptimisticDocument(record);
  try {
    let existing = null;
    try {
      existing = await getDocument(record.id);
    } catch {
      existing = null;
    }
    const last = lastLocalSaveAt.get(record.id) || "";
    if (
      existing &&
      existing.body != null &&
      String(existing.body) !== String(record.body || "") &&
      String(existing.updatedAt || "") > String(last) &&
      String(existing.updatedAt || "") > String(record.updatedAt || "")
    ) {
      const copy = {
        ...existing,
        id: createId(),
        title: `${existing.title || t("docs.untitled")} (${t("save.copySuffix")})`,
        updatedAt: nowIso(),
        createdAt: nowIso(),
        deletedAt: null,
      };
      await putDocument(copy);
      upsertOptimisticDocument(copy);
    }
    const saved = await putDocument(record);
    lastLocalSaveAt.set(record.id, saved?.updatedAt || record.updatedAt);
    scheduleSync();
    setSaveStatus(navigator.onLine ? "saved" : "offline");
    return record;
  } catch (err) {
    console.error(err);
    setSaveStatus("offline");
    throw err;
  }
}

async function startDocumentEditor(doc = {}) {
  await flushDocumentAutosave({ force: true });
  setSideTab("documents");
  documentDraft = {
    id: doc.id || null,
    annotations: Array.isArray(doc.annotations) ? doc.annotations.slice() : [],
  };
  if (els.documentEditor) els.documentEditor.hidden = false;
  if (els.documentsEditorEmpty) els.documentsEditorEmpty.hidden = true;
  setDocumentsEditing(true);
  syncEditorChrome();
  if (els.documentTitle) els.documentTitle.value = doc.title || "";
  if (els.documentBody) els.documentBody.value = doc.body || "";
  fillDocumentTimerOptions(doc.timerId || "");
  void fillTopicSelect(els.documentTopic, doc.topicId || "");
  if (els.documentDelete) els.documentDelete.hidden = !doc.id;
  renderDocumentAnnotations();
  renderDocumentBacklinks({ ...doc, id: documentDraft.id || createId() });
  updateDocumentPreview();
  await setDocumentViewMode(doc.body ? "read" : "edit");
  const help = document.getElementById("document-help-popover");
  if (help) help.hidden = true;
  if (doc.id) {
    upsertOptimisticDocument(
      buildDocumentRecordFromEditor({
        title: doc.title || t("docs.untitled"),
        body: doc.body || "",
        timerId: doc.timerId || els.documentTimer?.value || null,
      })
    );
  }
  setSaveStatus("saved");
  if (documentViewMode === "edit") els.documentTitle?.focus();
}

function renderDocumentsList() {
  fillDocumentsTimerFilterOptions();
  const rows = currentFilteredDocuments();
  if (!els.documentsList) return;
  if (!rows.length) {
    els.documentsList.innerHTML = `<p class="history-empty">${escapeHtml(t("docs.empty"))}</p>`;
    return;
  }
  const groups = groupNotesByTimer(rows, timersCache);
  els.documentsList.innerHTML = groups
    .map((group) => {
      const cards = group.notes
        .map((d) => {
          const snippet = (d.body || "").slice(0, 140);
          const pin = d.pinned ? `<span class="entry-status" data-status="concluida">${escapeHtml(t("notes.pinned"))}</span>` : "";
          return `
        <article class="note-card document-card" data-document-id="${escapeHtml(d.id)}" tabindex="0">
          ${ctxMenuTriggerButton(t("ctx.more"))}
          <header>
            <h3>${escapeHtml(d.title || t("docs.untitled"))}</h3>
            ${pin}
          </header>
          <div class="markdown-body note-snippet">${renderNoteMarkdown(snippet)}</div>
          <div class="import-actions">
            <button type="button" class="btn btn-secondary btn-compact" data-edit-document="${d.id}">${escapeHtml(t("common.open"))}</button>
          </div>
        </article>`;
        })
        .join("");
      return `
      <section class="notes-group">
        <header class="notes-group-head">
          <span class="notes-group-swatch" style="--swatch:${escapeHtml(group.color)}" aria-hidden="true"></span>
          <h3>${escapeHtml(group.label)}</h3>
          <span class="notes-group-count">${group.notes.length}</span>
        </header>
        <div class="notes-group-list">${cards}</div>
      </section>`;
    })
    .join("");
}

async function saveDocument(event) {
  event.preventDefault();
  const title = els.documentTitle?.value?.trim();
  if (!title) return;
  const now = nowIso();
  const record = {
    id: documentDraft.id || createId(),
    title,
    body: currentDocumentMarkdown(),
    timerId: els.documentTimer?.value || null,
    topicId: els.documentTopic?.value || null,
    scheduledId: null,
    sessionId: null,
    filename: documentsCache.find((d) => d.id === documentDraft.id)?.filename || `${title}.md`,
    links: [],
    annotations: documentDraft.annotations || [],
    pinned: Boolean(documentsCache.find((d) => d.id === documentDraft.id)?.pinned),
    sortOrder: Number(documentsCache.find((d) => d.id === documentDraft.id)?.sortOrder) || 0,
    createdAt: documentDraft.id
      ? documentsCache.find((d) => d.id === documentDraft.id)?.createdAt || now
      : now,
    updatedAt: now,
    deletedAt: null,
  };
  await putDocument(record);
  await refreshCaches();
  hideDocumentEditor();
  renderDocumentsList();
  scheduleSync();
  showToast(t("toast.docSaved"), { tone: "success" });
}

async function deleteCurrentDocument() {
  if (!documentDraft.id) return;
  await deleteDocumentWithUndo(documentDraft.id);
}

async function openWikiTarget(kind, id) {
  if (kind === "document") {
    await openDocuments();
    const doc = documentsCache.find((d) => d.id === id) || (await getDocument(id));
    if (doc) await startDocumentEditor(doc);
    return;
  }
  await openNotes();
  const note = notesCache.find((n) => n.id === id);
  if (note) {
    setSideTab("notes");
    startNoteEditor(note);
  }
}

function showWikiSuggest(query, caret) {
  if (!els.wikiSuggest || !els.documentBody) return;
  const suggestions = suggestWikiTargets(query, {
    notes: notesCache,
    documents: documentsCache,
    timers: timersCache,
  });
  if (!suggestions.length) {
    els.wikiSuggest.hidden = true;
    return;
  }
  els.wikiSuggest.hidden = false;
  els.wikiSuggest.dataset.caret = String(caret);
  els.wikiSuggest.innerHTML = suggestions
    .map(
      (s) =>
        `<button type="button" class="wiki-suggest-item" role="option" data-wiki-insert="${escapeHtml(s.title)}">${escapeHtml(s.label)}</button>`
    )
    .join("");
}

function maybeShowWikiSuggestFromEditor() {
  if (!els.wikiSuggest || !documentEditorMounted) return;
  const before = getEditorTextBeforeCursor();
  const at = before.lastIndexOf("@");
  const br = before.lastIndexOf("[[");
  const trigger = Math.max(at, br);
  if (trigger < 0) {
    els.wikiSuggest.hidden = true;
    return;
  }
  const chunk = before.slice(trigger);
  if (chunk.includes("]]") || chunk.includes("\n")) {
    els.wikiSuggest.hidden = true;
    return;
  }
  const query = chunk.replace(/^(\[\[|@)/, "");
  showWikiSuggest(query, trigger);
}

function insertWikiSuggestion(title) {
  if (documentEditorMounted && getNotesEditor()) {
    const before = getEditorTextBeforeCursor();
    const trigger = Math.max(before.lastIndexOf("[["), before.lastIndexOf("@"));
    if (trigger < 0) return;
    const chunk = before.slice(trigger);
    const insert = chunk.startsWith("@") ? `[[${title}]]` : `[[${title}]]`;
    replaceTextBeforeCursor(chunk.length, insert);
    if (els.wikiSuggest) els.wikiSuggest.hidden = true;
    syncDocumentBodyFromEditor();
    updateDocumentPreview();
    return;
  }
  const area = els.documentBody;
  if (!area) return;
  const value = area.value;
  const caret = area.selectionStart || 0;
  const before = value.slice(0, caret);
  const trigger = Math.max(before.lastIndexOf("[["), before.lastIndexOf("@"));
  if (trigger < 0) return;
  const prefix = before.slice(0, trigger);
  const after = value.slice(caret);
  const insert = before.slice(trigger).startsWith("@") ? `[[${title}]]` : `[[${title}`;
  const needsClose = insert.endsWith("]]") ? "" : "]]";
  area.value = `${prefix}${insert}${needsClose}${after}`;
  const nextCaret = (prefix + insert + needsClose).length;
  area.setSelectionRange(nextCaret, nextCaret);
  els.wikiSuggest.hidden = true;
  updateDocumentPreview();
  area.focus();
}

async function copyDocumentPermalink() {
  syncDocumentBodyFromEditor();
  const area = els.documentBody;
  if (!area) return;
  const selected = documentEditorMounted ? getEditorSelectedText().trim() : "";
  const start = area.selectionStart || 0;
  const end = area.selectionEnd || 0;
  const quote =
    selected ||
    area.value.slice(start, end).trim() ||
    area.value.split("\n").find((l) => l.trim()) ||
    "";
  if (!quote) {
    showToast(t("docs.selectPassage"), { tone: "warn" });
    return;
  }
  const blockId = createId().slice(0, 8);
  const title = els.documentTitle?.value?.trim() || t("docs.untitled");
  area.value = ensureBlockAnchor(area.value, quote, blockId);
  if (documentEditorMounted) setMarkdown(area.value);
  documentDraft.annotations = [
    ...(documentDraft.annotations || []),
    { id: blockId, quote: quote.slice(0, 500), body: "", createdAt: nowIso(), updatedAt: nowIso() },
  ];
  renderDocumentAnnotations();
  updateDocumentPreview();
  const link = `[[${title}^${blockId}]]`;
  try {
    await navigator.clipboard.writeText(link);
    showToast(t("docs.permalinkCopied", { link }), { tone: "success" });
  } catch {
    showToast(link, { tone: "success" });
  }
}

/* -------------------- Timers -------------------- */

function timerIconItems() {
  return TIMER_ICONS.map((icon) => ({ value: icon, label: timerIconLabel(icon) }));
}

async function selectActiveTimer(id, { reset = true, applySettings = true } = {}) {
  const timer = timersCache.find((t) => t.id === id) || (await getTimer(id));
  if (!timer || timer.deletedAt || timer.archived) return;
  activeTimerId = timer.id;
  try {
    localStorage.setItem(ACTIVE_TIMER_ID_KEY, activeTimerId);
  } catch {
    /* ignore */
  }
  if (applySettings) {
    const mins = timerToSettingsMinutes(timer);
    settings = { ...settings, ...mins };
    saveSettings();
  }
  updateActiveTimerChip();
  renderTimersList();
  if (reset) await resetPhase();
}

function hideTimerEditor() {
  if (!els.timerEditor) return;
  els.timerEditor.hidden = true;
  timerDraft = { id: null, color: TIMER_COLORS[0] };
  if (els.timerArchive) els.timerArchive.hidden = true;
}

function ensureTimerEditorChrome() {
  if (els.timerColorSwatches && !els.timerColorSwatches.dataset.ready) {
    els.timerColorSwatches.innerHTML = TIMER_COLORS.map(
      (color) =>
        `<button type="button" class="timer-swatch" data-color="${color}" style="--swatch:${color}" aria-label="${escapeHtml(t("subjects.colorAria", { color }))}"></button>`
    ).join("");
    els.timerColorSwatches.dataset.ready = "1";
  }
  syncNeuMenu(
    els.timerIcon,
    els.timerIconBtn,
    els.timerIconMenu,
    timerIconItems(),
    els.timerIcon?.value || "circle"
  );
}

function syncTimerSwatchSelection() {
  if (!els.timerColorSwatches) return;
  els.timerColorSwatches.querySelectorAll(".timer-swatch").forEach((btn) => {
    btn.classList.toggle("is-selected", btn.getAttribute("data-color") === timerDraft.color);
  });
}

function startTimerEditor(timer = null) {
  ensureTimerEditorChrome();
  setSideTab("timers");
  const base = timer || {
    id: null,
    name: "",
    subject: "",
    color: TIMER_COLORS[(timersCache.length || 0) % TIMER_COLORS.length],
    icon: "circle",
    focusSeconds: settings.focus * 60,
    shortBreakSeconds: settings.shortBreak * 60,
    longBreakSeconds: settings.longBreak * 60,
    longBreakEvery: settings.sessionsUntilLong,
  };
  timerDraft = { id: base.id || null, color: base.color || TIMER_COLORS[0] };
  els.timerEditor.hidden = false;
  els.timerName.value = base.name || "";
  els.timerSubject.value = base.subject || "";
  const iconValue = base.icon || "circle";
  if (els.timerIcon) els.timerIcon.value = iconValue;
  syncNeuMenu(
    els.timerIcon,
    els.timerIconBtn,
    els.timerIconMenu,
    timerIconItems(),
    iconValue
  );
  els.timerFocus.value = String(Math.max(1, Math.round((base.focusSeconds || 1500) / 60)));
  els.timerShort.value = String(Math.max(1, Math.round((base.shortBreakSeconds || 300) / 60)));
  els.timerLong.value = String(Math.max(1, Math.round((base.longBreakSeconds || 900) / 60)));
  els.timerEvery.value = String(Math.max(1, Number(base.longBreakEvery) || 4));
  if (els.timerArchive) els.timerArchive.hidden = !timer?.id;
  syncTimerSwatchSelection();
  els.timerName.focus();
}

function renderTimersList() {
  if (!els.timersList) return;
  if (!timersCache.length) {
    els.timersList.innerHTML = `<p class="history-empty">${escapeHtml(t("subjects.emptyTimers"))}</p>`;
    return;
  }
  els.timersList.innerHTML = timersCache
    .map((timer, index) => {
      const active = timer.id === activeTimerId;
      const subject = timer.subject ? `<span class="entry-meta">${escapeHtml(localizedUserLabel(timer.subject))}</span>` : "";
      return `
        <article class="timer-card${active ? " is-active" : ""}" data-timer-id="${timer.id}" draggable="true" style="--timer-color:${escapeHtml(timer.color || TIMER_COLORS[0])}">
          <button type="button" class="timer-drag-handle" data-drag-handle aria-label="${escapeHtml(t("subjects.dragReorder"))}" title="${escapeHtml(t("subjects.dragReorder"))}">
            <span aria-hidden="true">⋮⋮</span>
          </button>
          <button type="button" class="timer-select" data-select-timer="${timer.id}" aria-pressed="${active}">
            <span class="timer-card-swatch" aria-hidden="true"></span>
            <span class="timer-card-copy">
              <strong>${escapeHtml(localizedUserLabel(timer.name, "timer.fallback"))}</strong>
              ${timer.subject ? `<span class="entry-meta">${escapeHtml(localizedUserLabel(timer.subject))}</span>` : ""}
              <span class="entry-meta">${Math.round((timer.focusSeconds || 1500) / 60)} / ${Math.round((timer.shortBreakSeconds || 300) / 60)} / ${Math.round((timer.longBreakSeconds || 900) / 60)} min</span>
            </span>
            ${active ? `<span class="timer-active-badge">${escapeHtml(t("subjects.active"))}</span>` : ""}
          </button>
          <div class="timer-card-actions">
            <button type="button" class="btn btn-ghost btn-compact" data-move-timer="up" data-timer-id="${timer.id}" ${index === 0 ? "disabled" : ""} aria-label="${escapeHtml(t("subjects.moveUp"))}" title="${escapeHtml(t("subjects.moveUp"))}">↑</button>
            <button type="button" class="btn btn-ghost btn-compact" data-move-timer="down" data-timer-id="${timer.id}" ${index === timersCache.length - 1 ? "disabled" : ""} aria-label="${escapeHtml(t("subjects.moveDown"))}" title="${escapeHtml(t("subjects.moveDown"))}">↓</button>
            <details class="timer-menu">
              <summary class="btn btn-ghost btn-compact" aria-label="${escapeHtml(t("common.moreActions"))}">⋯</summary>
              <div class="timer-menu-pop" role="menu">
                <button type="button" role="menuitem" data-edit-timer="${timer.id}">${escapeHtml(t("common.edit"))}</button>
                <button type="button" role="menuitem" class="danger" data-archive-timer="${timer.id}">${escapeHtml(t("subjects.archive"))}</button>
              </div>
            </details>
          </div>
        </article>`;
    })
    .join("");
}

async function saveTimer(event) {
  event.preventDefault();
  const name = els.timerName.value.trim();
  if (!name) return;
  const now = nowIso();
  const key = normalizeTimerNameKey(name);
  let existing = timerDraft.id ? timersCache.find((t) => t.id === timerDraft.id) || (await getTimer(timerDraft.id)) : null;
  if (!existing) {
    existing = timersCache.find((t) => normalizeTimerNameKey(t.name || t.subject) === key) || null;
  }
  const sortOrder = existing ? existing.sortOrder : timersCache.length;
  const record = {
    ...(existing || createDefaultTimerRecord({ id: createId() })),
    id: existing?.id || createId(),
    name,
    subject: els.timerSubject.value.trim() || null,
    color: timerDraft.color || existing?.color || TIMER_COLORS[0],
    icon: els.timerIcon.value || existing?.icon || "circle",
    focusSeconds: clampInt(els.timerFocus.value, 1, 180, settings.focus) * 60,
    shortBreakSeconds: clampInt(els.timerShort.value, 1, 60, settings.shortBreak) * 60,
    longBreakSeconds: clampInt(els.timerLong.value, 1, 90, settings.longBreak) * 60,
    longBreakEvery: clampInt(els.timerEvery.value, 1, 12, settings.sessionsUntilLong),
    sortOrder,
    archived: false,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: null,
  };
  await putTimer(record);
  await refreshCaches();
  hideTimerEditor();
  renderTimersList();
  if (record.id === activeTimerId) {
    await selectActiveTimer(record.id, { reset: !running, applySettings: true });
  }
  scheduleSync();
}

async function archiveCurrentTimer() {
  if (!timerDraft.id) return;
  if (timersCache.length <= 1) {
    await uiAlert({ title: t("subjects.title"), message: t("timer.keepOne") });
    return;
  }
  const ok = await uiConfirm({
    title: t("timer.archiveTitle"),
    message: t("timer.archiveMessage"),
    okLabel: t("subjects.archive"),
    tone: "danger",
  });
  if (!ok) return;
  const existing = timersCache.find((t) => t.id === timerDraft.id) || (await getTimer(timerDraft.id));
  if (!existing) return;
  await putTimer({ ...existing, archived: true, updatedAt: nowIso() });
  const wasActive = timerDraft.id === activeTimerId;
  hideTimerEditor();
  await refreshCaches();
  if (wasActive && timersCache[0]) {
    await selectActiveTimer(timersCache[0].id, { reset: true, applySettings: true });
  } else {
    renderTimersList();
  }
  scheduleSync();
}

async function reorderTimer(id, direction) {
  const index = timersCache.findIndex((t) => t.id === id);
  if (index < 0) return;
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= timersCache.length) return;
  const a = timersCache[index];
  const b = timersCache[swapWith];
  const aOrder = a.sortOrder;
  const bOrder = b.sortOrder;
  await putTimers([
    { ...a, sortOrder: bOrder, updatedAt: nowIso() },
    { ...b, sortOrder: aOrder, updatedAt: nowIso() },
  ]);
  await refreshCaches();
  renderTimersList();
  scheduleSync();
}

async function onTimersListClick(event) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (target.closest("[data-drag-handle]")) return;
  const selectId = target.closest("[data-select-timer]")?.getAttribute("data-select-timer");
  if (selectId) {
    await selectActiveTimer(selectId, { reset: true, applySettings: true });
    return;
  }
  const editId = target.closest("[data-edit-timer]")?.getAttribute("data-edit-timer");
  if (editId) {
    const menu = target.closest("details.timer-menu");
    if (menu) menu.open = false;
    const timer = timersCache.find((t) => t.id === editId);
    if (timer) startTimerEditor(timer);
    return;
  }
  const archiveId = target.closest("[data-archive-timer]")?.getAttribute("data-archive-timer");
  if (archiveId) {
    const menu = target.closest("details.timer-menu");
    if (menu) menu.open = false;
    const timer = timersCache.find((t) => t.id === archiveId);
    if (!timer) return;
    const ok = await uiConfirm({
      title: t("timer.archiveTitle"),
      message: t("timer.archiveNamed", { name: localizedUserLabel(timer.name, "timer.fallback") }),
      okLabel: t("subjects.archive"),
      tone: "danger",
      danger: true,
    });
    if (!ok) return;
    await putTimer({ ...timer, archived: true, updatedAt: new Date().toISOString() });
    if (activeTimerId === archiveId) {
      const next = (await listTimers()).find((t) => !t.archived);
      if (next) {
        await selectActiveTimer(next.id, { reset: false, applySettings: true });
      } else {
        activeTimerId = null;
        try {
          localStorage.removeItem(ACTIVE_TIMER_ID_KEY);
        } catch {
          /* ignore */
        }
      }
    }
    await refreshCaches();
    renderTimersList();
    render();
    scheduleSync();
    return;
  }
  const move = target.getAttribute("data-move-timer");
  const moveId = target.getAttribute("data-timer-id");
  if (move && moveId) await reorderTimer(moveId, move);
}

let dragTimerId = null;

function onTimersListDragStart(event) {
  const card = event.target instanceof HTMLElement ? event.target.closest(".timer-card") : null;
  if (!card || !(event instanceof DragEvent) || !event.dataTransfer) return;
  dragTimerId = card.getAttribute("data-timer-id");
  if (!dragTimerId) return;
  card.classList.add("is-dragging");
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", dragTimerId);
}

function onTimersListDragEnd(event) {
  const card = event.target instanceof HTMLElement ? event.target.closest(".timer-card") : null;
  card?.classList.remove("is-dragging");
  els.timersList?.querySelectorAll(".timer-card.is-drop-target").forEach((el) => el.classList.remove("is-drop-target"));
  dragTimerId = null;
}

function onTimersListDragOver(event) {
  if (!(event instanceof DragEvent) || !dragTimerId) return;
  event.preventDefault();
  const card = event.target instanceof HTMLElement ? event.target.closest(".timer-card") : null;
  if (!card || card.getAttribute("data-timer-id") === dragTimerId) return;
  els.timersList?.querySelectorAll(".timer-card.is-drop-target").forEach((el) => el.classList.remove("is-drop-target"));
  card.classList.add("is-drop-target");
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
}

async function onTimersListDrop(event) {
  if (!(event instanceof DragEvent)) return;
  event.preventDefault();
  const card = event.target instanceof HTMLElement ? event.target.closest(".timer-card") : null;
  const fromId = dragTimerId || event.dataTransfer?.getData("text/plain");
  const toId = card?.getAttribute("data-timer-id");
  els.timersList?.querySelectorAll(".timer-card.is-drop-target").forEach((el) => el.classList.remove("is-drop-target"));
  if (!fromId || !toId || fromId === toId) return;
  const fromIndex = timersCache.findIndex((t) => t.id === fromId);
  const toIndex = timersCache.findIndex((t) => t.id === toId);
  if (fromIndex < 0 || toIndex < 0) return;
  const next = timersCache.slice();
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  const now = new Date().toISOString();
  await Promise.all(next.map((timer, index) => putTimer({ ...timer, sortOrder: index, updatedAt: now })));
  await refreshCaches();
  renderTimersList();
  scheduleSync();
}

/* -------------------- Agenda -------------------- */

function closeAgendaDetail() {
  if (els.agendaDetail) els.agendaDetail.hidden = true;
}

async function openAgenda() {
  // Primary view: keep header/tabbar visible; do not cover them with overlay.
  editalPanelApi?.close();
  closeSettings();
  closeHistory();
  closeAuthModal({ restoreFocus: false });
  if (els.dadosModal) els.dadosModal.hidden = true;
  if (els.scheduleModal) els.scheduleModal.hidden = true;
  closePrivacy();
  if (!els.notesPanel.hidden) {
    applyNotesOpen(false);
    await hideNoteEditor();
    await hideDocumentEditor();
  }
  closeSubjectsRail();
  await refreshCaches();
  els.agendaPanel.hidden = false;
  els.agendaPanel.setAttribute("role", "region");
  els.agendaPanel.removeAttribute("aria-modal");
  els.agendaOpen?.setAttribute("aria-expanded", "true");
  if (els.gcalToggle) els.gcalToggle.checked = isGcalLayerEnabled();
  updateGcalChrome();
  await renderAgenda();
  syncChromeNav("agenda");
  syncOverlay();
}

function closeAgenda() {
  if (!els.agendaPanel || els.agendaPanel.hidden) return;
  els.agendaPanel.hidden = true;
  els.agendaOpen?.setAttribute("aria-expanded", "false");
  closeAgendaDetail();
  syncOverlay();
  syncChromeNav(getActivePrimaryView());
  els.agendaOpen?.focus();
}

function setAgendaView(view) {
  agendaView = view === "day" || view === "month" ? view : "week";
  for (const [key, el] of [
    ["day", els.agendaViewDay],
    ["week", els.agendaViewWeek],
    ["month", els.agendaViewMonth],
  ]) {
    if (!el) continue;
    const active = key === agendaView;
    el.classList.toggle("is-active", active);
    el.setAttribute("aria-selected", String(active));
  }
}

function renderGcalCalendarChips(calendars) {
  if (!els.gcalCalendars) return;
  const selected = new Set(loadSelectedCalendarIds());
  const list = calendars || [];
  if (!list.length) {
    els.gcalCalendars.innerHTML = `<p class="history-hint">${escapeHtml(t("agenda.noCalendars"))}</p>`;
    return;
  }
  els.gcalCalendars.innerHTML = list
    .map((cal) => {
      const color = cal.backgroundColor || cal.color || "#9aa0a6";
      const checked = selected.size ? selected.has(cal.id) : Boolean(cal.selected || cal.primary);
      return `
        <label class="agenda-cal-chip" style="--cal-color:${escapeHtml(color)}">
          <input type="checkbox" value="${escapeHtml(cal.id)}" ${checked ? "checked" : ""} />
          <span class="agenda-cal-chip-swatch" aria-hidden="true"></span>
          <span class="agenda-cal-chip-label">${escapeHtml(cal.summary || cal.id)}</span>
        </label>`;
    })
    .join("");
  const ids = [...els.gcalCalendars.querySelectorAll("input:checked")].map((input) => input.value);
  saveSelectedCalendarIds(ids.length ? ids : list.filter((c) => c.primary).map((c) => c.id));
}

function updateGcalChrome() {
  const enabled = isGcalLayerEnabled();
  const token = getStoredGcalToken();
  const tokenState = getGcalTokenState();
  const email = getGcalAccountEmail() || "";
  const connected = Boolean(token) && tokenState === "ok";
  const expired = !connected && (tokenState === "expired" || Boolean(email && !token));

  if (els.gcalToggle) els.gcalToggle.checked = enabled;
  // Exclusive actions: connect | reconnect | connected+disconnect
  if (els.gcalConnect) els.gcalConnect.hidden = connected || expired;
  if (els.gcalReconnect) els.gcalReconnect.hidden = !expired;
  if (els.gcalDisconnect) els.gcalDisconnect.hidden = !connected;
  if (els.gcalAccount) els.gcalAccount.hidden = !(connected && email);
  if (els.gcalAccountEmail) els.gcalAccountEmail.textContent = email || "";
  if (els.gcalPickerWrap) els.gcalPickerWrap.hidden = !(enabled && connected);
  if (!connected && els.gcalCalendars) els.gcalCalendars.innerHTML = "";
}

function setGcalStatus(message, { tone = "info" } = {}) {
  if (!els.gcalStatus) return;
  els.gcalStatus.textContent = message || "";
  els.gcalStatus.dataset.tone = tone;
}

function gcalEventsToBlocks(events) {
  return (events || []).map((event) => {
    const start = new Date(event.start);
    const end = new Date(event.end || event.start);
    return {
      id: event.id,
      title: event.title || t("docs.untitledParen"),
      start,
      end,
      color: event.color || "#9aa0a6",
      subject: null,
      timerId: null,
      session: null,
      source: "gcal",
      allDay: Boolean(event.allDay),
      htmlLink: event.htmlLink || null,
    };
  });
}

function renderAgendaSummary(sessionBlocks) {
  const { rows, totalMs } = summarizeBySubject(sessionBlocks);
  if (els.agendaSummaryTotal) els.agendaSummaryTotal.textContent = formatDurationShort(totalMs);
  if (els.agendaEmpty) els.agendaEmpty.hidden = rows.length > 0;
  if (els.agendaDonutWrap) els.agendaDonutWrap.classList.toggle("is-empty", rows.length === 0);
  if (els.agendaSubjectList) {
    els.agendaSubjectList.innerHTML = rows
      .map(
        (row) => `
        <li class="agenda-subject-row">
          <span class="agenda-subject-swatch" style="background:${escapeHtml(row.color)}"></span>
          <span class="agenda-subject-name">${escapeHtml(row.subject)}</span>
          <span class="agenda-subject-meta">${row.count} · ${formatDurationShort(row.ms)}</span>
        </li>`
      )
      .join("");
  }
  if (els.agendaDonut) {
    if (!rows.length || !totalMs) {
      els.agendaDonut.innerHTML = `<circle cx="21" cy="21" r="15.5" fill="none" stroke="var(--border)" stroke-width="5"></circle>`;
    } else {
      const circumference = 2 * Math.PI * 15.5;
      let offset = 0;
      const slices = rows
        .map((row) => {
          const len = (row.ms / totalMs) * circumference;
          const slice = `<circle cx="21" cy="21" r="15.5" fill="none" stroke="${escapeHtml(row.color)}" stroke-width="5" stroke-dasharray="${len} ${circumference - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 21 21)"></circle>`;
          offset += len;
          return slice;
        })
        .join("");
      els.agendaDonut.innerHTML = slices;
    }
  }
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function renderTimedBoard(days, blocks) {
  const today = new Date();
  agendaHourRange = visibleHourRange(blocks, { fullDay: agendaFullDay });
  const { startHour, endHour, hourCount } = agendaHourRange;
  const nowPct = nowLineTop(today, agendaHourRange);
  const gutter = Array.from({ length: hourCount }, (_, i) => {
    const h = startHour + i;
    return `<div class="agenda-gutter-hour" style="top:${(i / hourCount) * 100}%"><span>${hourLabel(h)}</span></div>`;
  }).join("");
  const heads = days
    .map((day) => {
      const dayStart = startOfDay(day);
      const isToday = isSameDay(day, today);
      return `<header class="agenda-day-head${isToday ? " is-today" : ""}" data-day="${dayStart.toISOString()}">${escapeHtml(formatAgendaDayHead(day, getLocale()))}</header>`;
    })
    .join("");
  const cols = days
    .map((day) => {
      const dayStart = startOfDay(day);
      const isToday = isSameDay(day, today);
      const items = blocks
        .filter((b) => b.end > dayStart && b.start < addDays(dayStart, 1))
        .map((block) => {
          const style = blockStyleForDay(block, dayStart, agendaHourRange);
          return `<div class="agenda-block-wrap" style="top:${style.top};height:${style.height}"><button type="button" class="agenda-block agenda-block-${block.source}" data-block-id="${escapeHtml(block.id)}" data-block-source="${escapeHtml(block.source)}" style="--block-color:${escapeHtml(block.color)}"><span>${escapeHtml(block.title)}</span></button>${ctxMenuTriggerButton(t("ctx.more"))}</div>`;
        })
        .join("");
      const nowLine =
        isToday && nowPct != null
          ? `<div class="agenda-now-line" style="top:${nowPct}%" aria-hidden="true"><span></span></div>`
          : "";
      return `<div class="agenda-day-col${isToday ? " is-today" : ""}" data-day="${dayStart.toISOString()}" tabindex="0">${nowLine}${items}</div>`;
    })
    .join("");
  return `
    <div class="agenda-timeboard agenda-cols-${days.length}" data-hour-start="${startHour}" data-hour-end="${endHour}">
      <div class="agenda-timeboard-head">
        <div class="agenda-gutter-spacer" aria-hidden="true"></div>
        <div class="agenda-day-heads">${heads}</div>
      </div>
      <div class="agenda-timeboard-body" data-agenda-scroll>
        <div class="agenda-gutter" aria-hidden="true">${gutter}</div>
        <div class="agenda-day-cols">${cols}</div>
      </div>
    </div>`;
}

function scrollAgendaToWorkingHours() {
  const scroller = els.agendaBoard?.querySelector("[data-agenda-scroll]");
  if (!scroller) return;
  if (!agendaFullDay) {
    scroller.scrollTop = 0;
    return;
  }
  const bodyHeight = scroller.querySelector(".agenda-day-cols")?.scrollHeight || scroller.scrollHeight;
  const hourHeight = bodyHeight / 24;
  const now = new Date();
  const targetHour = Math.max(0, Math.min(20, now.getHours() >= 7 ? now.getHours() - 1 : 7));
  scroller.scrollTop = Math.round(targetHour * hourHeight);
}

function renderMonthBoard(range, blocks) {
  const labels = weekdayLabels(getLocale())
    .map((label) => `<div class="agenda-month-dow">${escapeHtml(label)}</div>`)
    .join("");
  const cells = range.days
    .map((day) => {
      const dayStart = startOfDay(day);
      const inMonth = day.getMonth() === range.start.getMonth();
      const dayBlocks = blocks.filter((b) => b.end >= dayStart && b.start < addDays(dayStart, 1));
      const pills = dayBlocks
        .slice(0, 1)
        .map(
          (block) =>
            `<span class="agenda-month-pill-wrap"><button type="button" class="agenda-month-pill agenda-block-${block.source}" data-block-id="${escapeHtml(block.id)}" data-block-source="${escapeHtml(block.source)}" style="--block-color:${escapeHtml(block.color)}">${escapeHtml(block.title)}</button>${ctxMenuTriggerButton(t("ctx.more"))}</span>`
        )
        .join("");
      const more = dayBlocks.length > 1 ? `<span class="agenda-month-more">+${dayBlocks.length - 1}</span>` : "";
      return `
        <div class="agenda-month-cell${inMonth ? "" : " is-outside"}" data-day="${dayStart.toISOString()}" tabindex="0">
          <span class="agenda-month-daynum">${day.getDate()}</span>
          <div class="agenda-month-pills">${pills}${more}</div>
        </div>`;
    })
    .join("");
  return `<div class="agenda-month-grid">${labels}${cells}</div>`;
}

async function loadGcalForRange(range) {
  if (!isGcalLayerEnabled()) {
    gcalEventsCache = [];
    updateGcalChrome();
    return [];
  }
  try {
    await refreshGcalTokenFromSession();
    const token = await ensureGcalAccessToken();
    if (!token) {
      if (getGcalAccountEmail()) setGcalTokenState("expired");
      setGcalStatus(friendlyGcalError({ code: "GCAL_TOKEN_MISSING" }), { tone: "warn" });
      gcalEventsCache = [];
      updateGcalChrome();
      return [];
    }
    setGcalTokenState("ok");
    const calendars = loadCachedCalendars().length ? loadCachedCalendars() : await listGoogleCalendars();
    renderGcalCalendarChips(calendars);
    const events = await listGoogleEvents({
      timeMin: range.start.toISOString(),
      timeMax: range.end.toISOString(),
      calendarIds: loadSelectedCalendarIds(),
    });
    gcalEventsCache = events;
    setGcalStatus(events.length ? t("agenda.gcalEvents", { count: events.length }) : t("agenda.gcalConnectedShort"), {
      tone: "success",
    });
    updateGcalChrome();
    return events;
  } catch (err) {
    gcalEventsCache = [];
    if (err?.code === "GCAL_TOKEN_EXPIRED") setGcalTokenState("expired");
    setGcalStatus(friendlyGcalError(err), { tone: "error" });
    updateGcalChrome();
    return [];
  }
}

function scheduledToBlocks(list, range) {
  // Done/skipped stay off the planning layer — completed focus shows via sessionsToBlocks.
  return (list || [])
    .filter((s) => !s.deletedAt && s.status !== "cancelled" && s.status !== "done" && s.status !== "skipped")
    .map((s) => {
      const start = new Date(s.startsAt);
      const end = new Date(s.endsAt);
      if (end < range.start || start > range.end) return null;
      const timer = timersCache.find((t) => t.id === s.timerId);
      return {
        id: s.id,
        title: s.title || s.subject || "Estudo",
        start,
        end,
        color: timer?.color || "#4c6ef5",
        subject: s.subject,
        timerId: s.timerId,
        session: null,
        source: "scheduled",
        status: s.status,
        allDay: false,
        htmlLink: null,
        links: s.links || [],
        noteId: s.noteId || null,
      };
    })
    .filter(Boolean);
}

function defaultFocusMinutes() {
  return Math.max(5, Number(settings.focus) || 25);
}

function toDatetimeLocalValue(date) {
  const d = date instanceof Date ? date : new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDatePtBr(date) {
  const d = date instanceof Date ? date : new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function formatTimePtBr(date) {
  const d = date instanceof Date ? date : new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseScheduleDateTime(dateStr, timeStr) {
  const dateMatch = String(dateStr || "")
    .trim()
    .match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const timeMatch = String(timeStr || "")
    .trim()
    .match(/^(\d{1,2}):(\d{2})$/);
  if (!dateMatch || !timeMatch) return null;
  const day = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const year = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const stamp = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (Number.isNaN(stamp.getTime())) return null;
  if (stamp.getFullYear() !== year || stamp.getMonth() !== month - 1 || stamp.getDate() !== day) return null;
  return stamp;
}

function maskDatePtBrInput(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function maskTimePtBrInput(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function renderScheduleLinks() {
  if (!els.scheduleLinksList) return;
  const links = scheduleDraft.links || [];
  els.scheduleLinksList.innerHTML = links.length
    ? links
        .map(
          (link, index) =>
            `<div class="note-link-row"><a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.title || link.url)}</a><button type="button" class="btn btn-ghost btn-compact" data-schedule-link-remove="${index}">${escapeHtml(t("notes.removeLink"))}</button></div>`
        )
        .join("")
    : `<p class="history-hint">${escapeHtml(t("schedule.noMaterials"))}</p>`;
}

function fillScheduleSelects(selectedTimerId = "", selectedNoteId = "") {
  syncNeuMenu(
    els.scheduleTimer,
    els.scheduleTimerBtn,
    els.scheduleTimerMenu,
    [{ value: "", label: t("schedule.noPreset") }, ...timersCache.map((timer) => ({
      value: timer.id,
      label: localizedUserLabel(timer.name || timer.subject, "subjects.fallback"),
    }))],
    selectedTimerId || ""
  );
  syncNeuMenu(
    els.scheduleNote,
    els.scheduleNoteBtn,
    els.scheduleNoteMenu,
    [{ value: "", label: t("common.none") }, ...notesCache.map((note) => ({
      value: note.id,
      label: note.title || t("notes.untitled"),
    }))],
    selectedNoteId || ""
  );
}

function closeScheduleModal() {
  if (!els.scheduleModal || els.scheduleModal.hidden) return;
  els.scheduleModal.hidden = true;
  scheduleDraft = { id: null, links: [] };
  syncOverlay();
}

function openScheduleModal({ id = null, startsAt, endsAt, timerId = null } = {}) {
  const existing = id ? scheduledCache.find((row) => row.id === id) : null;
  const start = existing ? new Date(existing.startsAt) : startsAt instanceof Date ? startsAt : new Date();
  const end = existing
    ? new Date(existing.endsAt)
    : endsAt instanceof Date
      ? endsAt
      : new Date(start.getTime() + defaultFocusMinutes() * 60000);
  const duration = Math.max(5, Math.round((end.getTime() - start.getTime()) / 60000));
  scheduleDraft = { id: existing?.id || null, links: existing?.links ? [...existing.links] : [] };
  if (els.scheduleTitle) els.scheduleTitle.textContent = existing ? t("schedule.edit") : t("schedule.new");
  if (els.scheduleId) els.scheduleId.value = existing?.id || "";
  fillScheduleSelects(existing?.timerId || timerId || getActiveTimer()?.id || "", existing?.noteId || "");
  if (els.scheduleSubject) els.scheduleSubject.value = existing?.subject || getActiveTimer()?.subject || getActiveTimer()?.name || "";
  if (els.scheduleGoal) els.scheduleGoal.value = existing?.title || "";
  if (els.scheduleStart) els.scheduleStart.value = toDatetimeLocalValue(start);
  if (els.scheduleDate) els.scheduleDate.value = formatDatePtBr(start);
  if (els.scheduleTime) els.scheduleTime.value = formatTimePtBr(start);
  if (els.scheduleDuration) els.scheduleDuration.value = String(duration);
  if (els.scheduleDelete) els.scheduleDelete.hidden = !existing;
  if (els.scheduleError) {
    els.scheduleError.hidden = true;
    els.scheduleError.textContent = "";
  }
  if (els.scheduleLinkError) {
    els.scheduleLinkError.hidden = true;
    els.scheduleLinkError.textContent = "";
  }
  renderScheduleLinks();
  els.scheduleModal.hidden = false;
  els.panelOverlay.hidden = false;
  els.scheduleGoal?.focus();
}

async function saveScheduleForm(event) {
  event.preventDefault();
  const start =
    parseScheduleDateTime(els.scheduleDate?.value, els.scheduleTime?.value) ||
    (els.scheduleStart?.value ? new Date(els.scheduleStart.value) : null);
  const duration = Math.max(5, Number.parseInt(els.scheduleDuration.value, 10) || defaultFocusMinutes());
  const title = String(els.scheduleGoal.value || "").trim();
  if (!title || !start || Number.isNaN(start.getTime())) {
    if (els.scheduleError) {
      els.scheduleError.hidden = false;
      els.scheduleError.textContent = t("schedule.invalid");
    }
    return;
  }
  const end = new Date(start.getTime() + duration * 60000);
  if (els.scheduleStart) els.scheduleStart.value = toDatetimeLocalValue(start);
  const timerId = els.scheduleTimer.value || null;
  const timer = timerId ? timersCache.find((row) => row.id === timerId) : null;
  await putScheduled({
    id: els.scheduleId.value || createId(),
    timerId,
    subject: String(els.scheduleSubject.value || timer?.subject || timer?.name || "").trim() || "Estudo",
    title,
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    noteId: els.scheduleNote.value || null,
    links: normalizeLinks(scheduleDraft.links),
    status: "planned",
    createdAt: nowIso(),
    updatedAt: nowIso(),
    deletedAt: null,
  });
  closeScheduleModal();
  scheduledCache = await getAllScheduled();
  if (!els.agendaPanel.hidden) await renderAgenda();
  renderStudyStage();
}

async function deleteScheduleFromForm() {
  const id = els.scheduleId?.value;
  if (!id) return;
  await deleteScheduledWithUndo(id);
  closeScheduleModal();
}

function clearAgendaCreatePreview() {
  els.agendaBoard?.querySelectorAll(".agenda-slot-preview").forEach((node) => node.remove());
}

function updateAgendaCreatePreview(col, start, end) {
  clearAgendaCreatePreview();
  if (!col) return;
  const dayStart = startOfDay(new Date(col.getAttribute("data-day")));
  const preview = document.createElement("div");
  preview.className = "agenda-slot-preview";
  const style = blockStyleForDay({ start, end }, dayStart, agendaHourRange);
  preview.style.top = style.top;
  preview.style.height = style.height;
  col.appendChild(preview);
}

function onAgendaBoardPointerDown(event) {
  if (agendaView === "month") return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.closest("[data-block-id]") || target.closest(".ctx-menu-trigger")) return;
  const col = target.closest(".agenda-day-col");
  if (!col) return;
  const dayStart = new Date(col.getAttribute("data-day"));
  const start = slotTimeFromPointer(dayStart, event.clientY, col.getBoundingClientRect(), agendaHourRange);
  agendaCreateDrag = { col, start, end: new Date(start.getTime() + defaultFocusMinutes() * 60000), moved: false };
  col.setPointerCapture?.(event.pointerId);
  updateAgendaCreatePreview(col, agendaCreateDrag.start, agendaCreateDrag.end);
}

function onAgendaBoardPointerMove(event) {
  if (!agendaCreateDrag) return;
  const { col, start } = agendaCreateDrag;
  const pointer = slotTimeFromPointer(
    new Date(col.getAttribute("data-day")),
    event.clientY,
    col.getBoundingClientRect(),
    agendaHourRange
  );
  const actualStart = pointer < start ? pointer : start;
  const actualEnd = pointer < start ? start : pointer;
  // Keep at least one 5-minute slot when the drag is tiny.
  const minEnd = new Date(actualStart.getTime() + 5 * 60000);
  agendaCreateDrag.start = actualStart;
  agendaCreateDrag.end = actualEnd > minEnd ? actualEnd : minEnd;
  agendaCreateDrag.moved = true;
  updateAgendaCreatePreview(col, agendaCreateDrag.start, agendaCreateDrag.end);
}

function onAgendaBoardPointerUp() {
  if (!agendaCreateDrag) return;
  const { start, end, moved } = agendaCreateDrag;
  const finalEnd = moved ? end : new Date(start.getTime() + defaultFocusMinutes() * 60000);
  agendaCreateDrag = null;
  clearAgendaCreatePreview();
  openScheduleModal({ startsAt: start, endsAt: finalEnd });
}

async function renderAgenda() {
  renderReviewQueues();
  if (!els.agendaBoard) return;
  const range = rangeForView(agendaView, agendaAnchor);
  if (els.agendaHeading) els.agendaHeading.textContent = formatAgendaHeading(agendaView, range, getLocale());
  const timerMap = new Map(timersCache.map((t) => [t.id, t]));
  const sessionBlocks = sessionsToBlocks(sessionsCache, timerMap, range);
  const scheduledBlocks = scheduledToBlocks(scheduledCache, range);
  const gcalBlocks = gcalEventsToBlocks(await loadGcalForRange(range));
  agendaBlocks = [...sessionBlocks, ...scheduledBlocks, ...gcalBlocks].sort((a, b) => a.start - b.start);
  renderAgendaSummary(sessionBlocks);

  if (agendaView === "month") {
    els.agendaBoard.className = "agenda-board is-month";
    els.agendaBoard.innerHTML = renderMonthBoard(range, agendaBlocks);
  } else {
    els.agendaBoard.className = `agenda-board is-${agendaView}`;
    const days = agendaView === "day" ? [range.start] : range.days;
    els.agendaBoard.innerHTML = renderTimedBoard(days, agendaBlocks);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => scrollAgendaToWorkingHours());
    });
  }
}

function openAgendaDetail(blockId) {
  const block = agendaBlocks.find((b) => b.id === blockId);
  if (!block) return;
  if (block.source === "scheduled") {
    openScheduleModal({ id: block.id });
    return;
  }
  if (!els.agendaDetail) return;
  els.agendaDetail.hidden = false;
  if (els.agendaDetailTitle) els.agendaDetailTitle.textContent = block.title;
  const when = `${formatDateTime(block.start)} – ${formatLocaleTime(block.end)}`;
  const relatedNotes = notesCache.filter(
    (n) =>
      (block.session && n.sessionId === block.session.id) ||
      (block.timerId && n.timerId === block.timerId)
  );
  const notesHtml = relatedNotes.length
    ? `<ul class="agenda-related-notes">${relatedNotes
        .map(
          (n) =>
            `<li><button type="button" class="linkish" data-agenda-open-note="${n.id}">${escapeHtml(n.title || t("notes.untitled"))}</button></li>`
        )
        .join("")}</ul>`
    : `<p class="history-hint">${escapeHtml(t("agenda.noRelatedNotes"))}</p>`;
  const sourceLabel =
    block.source === "gcal"
      ? t("agenda.sourceGcal")
      : block.source === "done"
        ? t("agenda.sourceDone")
        : block.source === "scheduled"
          ? t("agenda.sourceScheduled")
          : t("agenda.sourceFocus");
  const durationLabel = formatDurationShort(Math.max(0, block.end - block.start));
  const linkHtml =
    block.source === "gcal" && block.htmlLink
      ? `<p><a href="${escapeHtml(block.htmlLink)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t("agenda.openGcal"))}</a></p>`
      : "";
  els.agendaDetailBody.innerHTML = `
    <p class="entry-meta">${escapeHtml(sourceLabel)} · ${escapeHtml(durationLabel)}</p>
    <p>${escapeHtml(when)}</p>
    ${block.subject ? `<p>${escapeHtml(t("agenda.subjectLine"))}<strong>${escapeHtml(block.subject)}</strong></p>` : ""}
    ${block.session?.label ? `<p>${escapeHtml(t("agenda.goalLine"))}<strong>${escapeHtml(block.session.label)}</strong></p>` : ""}
    ${linkHtml}
    <h4>${escapeHtml(t("agenda.relatedNotes"))}</h4>
    ${notesHtml}
  `;
}

async function handleGcalConnect() {
  if (!currentUser) {
    openAuthModal({ view: "main", mode: "signin" });
    return;
  }
  setGcalStatus(t("agenda.gcalConnecting"));
  try {
    const result = await connectGoogleCalendar();
    if (result?.redirected) return;
    setGcalLayerEnabled(true);
    setGcalTokenState("ok");
    if (els.gcalToggle) els.gcalToggle.checked = true;
    const email = currentUser?.email || currentUser?.user_metadata?.email || "";
    if (email) setGcalAccountEmail(email);
    setGcalStatus(t("agenda.gcalConnected"), { tone: "success" });
    updateGcalChrome();
    if (!els.agendaPanel.hidden) await renderAgenda();
  } catch (err) {
    setGcalStatus(friendlyGcalError(err), { tone: "error" });
  }
}

async function handleGcalReconnect() {
  clearGcalToken();
  setGcalTokenState("missing");
  await handleGcalConnect();
}

async function handleGcalDisconnect() {
  const ok = await uiConfirm({
    title: t("agenda.gcalDisconnectTitle"),
    message: t("agenda.gcalDisconnectMessage"),
    okLabel: t("agenda.gcalDisconnect"),
    tone: "danger",
  });
  if (!ok) return;
  await disconnectGoogleCalendar();
  if (els.gcalToggle) els.gcalToggle.checked = false;
  setGcalStatus(t("agenda.gcalDisconnected"), { tone: "info" });
  updateGcalChrome();
  if (!els.agendaPanel.hidden) await renderAgenda();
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
    if (isContextMenuOpen()) {
      event.preventDefault();
      closeContextMenu();
      return;
    }
    if (isAlarmActive()) {
      event.preventDefault();
      acknowledgeAlarm();
      return;
    }
    if (document.body.classList.contains("editor-focus")) {
      event.preventDefault();
      setEditorFocus(false);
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
    if (els.dadosModal && !els.dadosModal.hidden) {
      event.preventDefault();
      closeDadosPanel();
      return;
    }
    if (els.scheduleModal && !els.scheduleModal.hidden) {
      event.preventDefault();
      closeScheduleModal();
      return;
    }
    if (els.agendaDetail && !els.agendaDetail.hidden) {
      event.preventDefault();
      closeAgendaDetail();
      return;
    }
    if (els.agendaPanel && !els.agendaPanel.hidden) {
      event.preventDefault();
      closeAgenda();
      return;
    }
    if (!els.settingsPanel.hidden) {
      event.preventDefault();
      closeSettings();
      return;
    }
    if (els.shortcutsSheet && !els.shortcutsSheet.hidden) {
      event.preventDefault();
      closeShortcutsSheet();
      return;
    }
    if (sessionPlanCustomOpen) {
      event.preventDefault();
      sessionPlanCustomOpen = false;
      renderSessionPlan();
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

  const focusChord =
    (event.key === "f" || event.key === "F") &&
    (event.ctrlKey || event.metaKey) &&
    event.shiftKey;
  if (focusChord && !els.notesPanel?.hidden && isEditorSurfaceOpen()) {
    event.preventDefault();
    toggleEditorFocus();
    return;
  }

  if (isTypingTarget(event.target)) return;
  // Timer shortcuts belong to the app; on the landing, Space scrolls the page.
  if (!els.landing.hidden) return;
  // Letter shortcuts are unmodified only. Ctrl/Cmd/Alt combos belong to the browser
  // (Ctrl+R, Ctrl+Shift+R, Ctrl+F, Ctrl+L, Ctrl+T, and the same with Meta).
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (anyPanelOpen() && !(zenMode && (event.key === "z" || event.key === "Z" || event.code === "Space"))) return;
  if (event.key === "?" || (event.key === "/" && event.shiftKey)) {
    event.preventDefault();
    if (els.shortcutsSheet && !els.shortcutsSheet.hidden) closeShortcutsSheet();
    else openShortcutsSheet();
    return;
  }
  if (idleIsVisible() && !event.altKey && !event.ctrlKey && !event.metaKey) {
    if (event.key === "1" || event.key === "2" || event.key === "3" || event.key === "4") {
      event.preventDefault();
      const preset = SESSION_PRESETS[Number(event.key) - 1];
      if (preset) applySessionPlan(preset, { reset: true });
      return;
    }
    if (event.key === "c" || event.key === "C") {
      event.preventDefault();
      sessionPlanCustomOpen = !sessionPlanCustomOpen;
      renderSessionPlan();
      return;
    }
    if (event.key === "n" || event.key === "N") {
      event.preventDefault();
      void startIdleNote();
      return;
    }
    if (event.key === "d" || event.key === "D") {
      event.preventDefault();
      void startIdleDocument();
      return;
    }
    if (event.key === "g" || event.key === "G") {
      event.preventDefault();
      els.taskLabel?.focus();
      return;
    }
    if (event.key === "l" || event.key === "L") {
      event.preventDefault();
      els.focoIdleSubjects?.classList.add("is-open");
      setIdlePane("subjects");
      const active = els.focoIdleSubjectList?.querySelector(".foco-idle-subject.is-active");
      (active || els.focoIdleSubjectList)?.focus?.();
      return;
    }
    if (event.key === "[" || event.key === "]") {
      event.preventDefault();
      void cycleIdleSubject(event.key === "]" ? 1 : -1);
      return;
    }
    if (
      (event.key === "ArrowDown" || event.key === "ArrowUp") &&
      els.focoIdleSubjectList?.contains(document.activeElement)
    ) {
      event.preventDefault();
      void cycleIdleSubject(event.key === "ArrowDown" ? 1 : -1);
      return;
    }
  }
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
  } else if (event.key === "a" || event.key === "A") {
    event.preventDefault();
    if (els.agendaPanel?.hidden) openAgenda();
    else closeAgenda();
  } else if (event.key === "z" || event.key === "Z") {
    event.preventDefault();
    toggleZen();
  } else if (
    (event.key === "f" || event.key === "F") &&
    !els.notesPanel?.hidden &&
    isEditorSurfaceOpen()
  ) {
    event.preventDefault();
    toggleEditorFocus();
  }
}

const SW_RELOAD_FLAG = "pomodoro.swUpdateReload.v1";
const SW_UPDATE_MS = 30 * 60 * 1000;
let swRegistration = null;
let swUpdateToastShown = false;
let swReloading = false;

function renderAppVersion() {
  const el = document.getElementById("settings-app-version");
  if (el) el.textContent = APP_BUILD;
}

async function applyAppUpdate() {
  try {
    await flushAllEditors();
  } catch (err) {
    console.error(err);
  }
  const waiting = swRegistration?.waiting;
  const reloadOnce = () => {
    if (swReloading) return;
    swReloading = true;
    if (sessionStorage.getItem(SW_RELOAD_FLAG) === APP_BUILD) return;
    sessionStorage.setItem(SW_RELOAD_FLAG, APP_BUILD);
    location.reload();
  };
  if (!waiting) {
    reloadOnce();
    return;
  }
  navigator.serviceWorker.addEventListener("controllerchange", reloadOnce);
  waiting.postMessage("SKIP_WAITING");
  window.setTimeout(reloadOnce, 4000);
}

function offerAppUpdate() {
  if (!swRegistration?.waiting || !navigator.serviceWorker.controller) return;
  if (swUpdateToastShown) return;
  swUpdateToastShown = true;
  showToast(t("update.available"), {
    actionLabel: t("update.action"),
    sticky: true,
    onAction: () => applyAppUpdate(),
  });
}

function watchServiceWorker(registration) {
  swRegistration = registration;
  offerAppUpdate();
  registration.addEventListener("updatefound", () => {
    const worker = registration.installing;
    if (!worker) return;
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed") offerAppUpdate();
    });
  });
}

async function checkForAppUpdate() {
  if (!swRegistration) return;
  try {
    await swRegistration.update();
  } catch {
    /* offline or blocked */
  }
  offerAppUpdate();
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (sessionStorage.getItem(SW_RELOAD_FLAG)) sessionStorage.removeItem(SW_RELOAD_FLAG);
  const start = () => {
    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .then((registration) => {
        watchServiceWorker(registration);
        return checkForAppUpdate();
      })
      .catch(() => {});
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start);
  window.setInterval(() => {
    void checkForAppUpdate();
  }, SW_UPDATE_MS);
}

/* events */
function topicTitle(topicId) {
  return studyTopicsCache.find((row) => row.id === topicId)?.title || t("edital.topic");
}

function publishReviewHooks() {
  const pending = dueReviews(studyReviewsCache, dayKey());
  globalThis.__pomodoroIdleHooks = {
    ...(globalThis.__pomodoroIdleHooks || {}),
    pendingReviews: pending,
  };
}

function reviewRowsHtml(rows) {
  const today = dayKey();
  return rows
    .slice(0, 4)
    .map((row) => {
      const overdue = isOverdue(row, today);
      return `<div class="foco-idle-review-row${overdue ? " is-overdue" : ""}">
        <span>${escapeHtml(topicTitle(row.topicId))}${overdue ? ` · ${escapeHtml(t("revisao.overdue"))}` : ""}</span>
        <button type="button" class="btn btn-secondary btn-compact" data-review-start="${escapeHtml(row.id)}">${escapeHtml(t("revisao.start"))}</button>
      </div>`;
    })
    .join("");
}

function renderReviewQueues() {
  publishReviewHooks();
  const due = dueReviews(studyReviewsCache, dayKey());
  const intervals = document.getElementById("revisao-intervals");
  if (intervals && document.activeElement !== intervals) intervals.value = loadIntervals().join("/");
  const reminder = document.getElementById("revisao-reminder");
  if (reminder) reminder.checked = loadReminderEnabled();
  const idle = document.getElementById("foco-idle-reviews");
  const idleList = document.getElementById("foco-idle-reviews-list");
  const idleCount = document.getElementById("foco-idle-reviews-count");
  if (idle && idleList && idleCount) {
    idle.hidden = due.length === 0;
    idleCount.textContent = String(due.length);
    idleList.innerHTML = reviewRowsHtml(due);
  }
  const agenda = document.getElementById("agenda-reviews");
  const agendaList = document.getElementById("agenda-reviews-list");
  const agendaCount = document.getElementById("agenda-reviews-count");
  if (agenda && agendaList && agendaCount) {
    agenda.hidden = due.length === 0;
    agendaCount.textContent = String(due.length);
    agendaList.innerHTML = reviewRowsHtml(due);
  }
  if (els.idleStatReviews) {
    els.idleStatReviews.textContent = due.length ? t("idle.stat.reviewsCount", { count: due.length }) : t("idle.stat.reviewsEmpty");
  }
  maybeRemindReviews(due.length);
}

function maybeRemindReviews(count) {
  if (!count || !loadReminderEnabled() || typeof Notification === "undefined") return;
  if (Notification.permission !== "granted") return;
  const stamp = dayKey();
  try {
    if (sessionStorage.getItem("pomodoro.revisao.reminded") === stamp) return;
    sessionStorage.setItem("pomodoro.revisao.reminded", stamp);
  } catch {
    /* ignore */
  }
  new Notification(t("revisao.today"), { body: t("revisao.reminderBody", { count }) });
}

async function ensureTopicReviews(topicId) {
  if (!topicId) return;
  const existing = (await getAllStudyReviews()).some((row) => row.topicId === topicId && row.status === "pending");
  if (existing) return;
  const stamp = nowIso();
  const rows = scheduleInitialReviews(topicId, dayKey(), loadIntervals()).map((row) => ({
    ...row,
    id: createId(),
    createdAt: stamp,
    updatedAt: stamp,
    deletedAt: null,
  }));
  if (rows.length) await putStudyReviews(rows);
}

async function startReview(reviewId) {
  const review = studyReviewsCache.find((row) => row.id === reviewId) || (await getAllStudyReviews()).find((row) => row.id === reviewId);
  if (!review || running) return;
  activeReviewId = review.id;
  saveActiveTopicId(review.topicId);
  const topic = studyTopicsCache.find((row) => row.id === review.topicId);
  const parent = topic?.parentId ? studyTopicsCache.find((row) => row.id === topic.parentId) : topic;
  const timer = await ensureSubjectTimer(parent?.title || topic?.title || "Geral");
  await selectIdleSubject(timer.id);
  applySessionPlan(normalizeSessionPlan({ focus: 15, shortBreak: 5, longBreak: 15, sessionsUntilLong: 4, custom: true }), { reset: true });
  if (els.taskLabel) els.taskLabel.value = topic?.title || "";
  const note = notesCache.find((row) => !row.deletedAt && row.topicId === review.topicId);
  const doc = documentsCache.find((row) => !row.deletedAt && row.topicId === review.topicId);
  if (note) {
    await openNotes();
    await startNoteEditor(note, { reading: true });
  } else if (doc) {
    await openDocuments();
    await startDocumentEditor(doc);
    document.getElementById("document-mode-read")?.click();
  }
  syncChromeNav("foco");
  start();
  render(true);
}

function showReviewGrade() {
  const box = document.getElementById("revisao-grade");
  if (box) box.hidden = false;
}

async function finishReviewGrade(grade) {
  const review = studyReviewsCache.find((row) => row.id === activeReviewId);
  const box = document.getElementById("revisao-grade");
  if (box) box.hidden = true;
  if (!review) {
    activeReviewId = null;
    return;
  }
  const graded = gradeReview(review, grade, { today: dayKey(), intervals: loadIntervals() });
  await putStudyReview({ ...graded.done, updatedAt: nowIso() });
  await putStudyReview({ ...graded.next, id: createId(), createdAt: nowIso(), updatedAt: nowIso(), deletedAt: null });
  if (grade !== "hard") {
    const topic = studyTopicsCache.find((row) => row.id === review.topicId);
    if (topic && topic.status !== "mastered") {
      await putStudyTopic({ ...topic, status: grade === "easy" ? "mastered" : "reviewed", updatedAt: nowIso() });
    }
  }
  activeReviewId = null;
  await refreshCaches();
  renderReviewQueues();
  renderFocoIdle();
  scheduleSync();
}

async function ensureSubjectTimer(title) {
  const key = normalizeTimerNameKey(title || "");
  let timer = liveTimers().find((row) => normalizeTimerNameKey(row.name || row.subject) === key);
  if (timer) return timer;
  const base = createDefaultTimerRecord();
  timer = await putTimer({
    ...base,
    id: createId(),
    name: title || "Geral",
    subject: title || "Geral",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  });
  await refreshCaches();
  return timer;
}

async function startCycleNow() {
  const now = cycleNow(studyCycleCache, studyTopicsCache);
  if (!now || running) return;
  if (now.topicId) saveActiveTopicId(now.topicId);
  const timer = await ensureSubjectTimer(now.subject);
  await selectIdleSubject(timer.id);
  const plan = normalizeSessionPlan({ ...getEffectivePlan(), focus: now.minutes, custom: true });
  applySessionPlan(plan, { reset: true });
  if (els.taskLabel) els.taskLabel.value = now.topic || now.subject;
  start();
  render(true);
}

els.focoIdleCycle?.addEventListener("click", async (event) => {
  if (event.target.closest("#ciclo-start")) {
    await startCycleNow();
    return;
  }
  if (event.target.closest("#ciclo-skip") && studyCycleCache) {
    studyCycleCache = await putStudyCycle({ ...skipCycle(studyCycleCache), updatedAt: nowIso() });
    renderFocoIdle();
    scheduleSync();
  }
});

els.focoIdleCycle?.addEventListener("change", async (event) => {
  if (event.target?.id !== "ciclo-switch" || !studyCycleCache) return;
  studyCycleCache = await putStudyCycle({ ...selectCycleItem(studyCycleCache, event.target.value), updatedAt: nowIso() });
  renderFocoIdle();
  scheduleSync();
});

document.getElementById("foco-idle-reviews")?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-review-start]");
  if (btn) void startReview(btn.getAttribute("data-review-start"));
});
document.getElementById("agenda-reviews")?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-review-start]");
  if (btn) void startReview(btn.getAttribute("data-review-start"));
});
document.getElementById("revisao-grade")?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-review-grade]");
  if (btn) void finishReviewGrade(btn.getAttribute("data-review-grade"));
});
document.getElementById("revisao-intervals")?.addEventListener("change", (event) => {
  saveIntervals(event.target.value);
  event.target.value = loadIntervals().join("/");
});
document.getElementById("revisao-reminder")?.addEventListener("change", async (event) => {
  const on = Boolean(event.target.checked);
  saveReminderEnabled(on);
  if (on && typeof Notification !== "undefined" && Notification.permission === "default") {
    await Notification.requestPermission();
  }
  renderReviewQueues();
});

els.btnToggle.addEventListener("click", () => {
  ensureAudio();
  toggle();
});
els.btnPause?.addEventListener("click", () => {
  ensureAudio();
  toggle();
});
els.btnReset.addEventListener("click", () => resetPhase());
els.btnSkip.addEventListener("click", () => skip());
els.btnPickSubject?.addEventListener("click", () => openSubjectsRail());
els.shortcutsOpen?.addEventListener("click", () => {
  if (els.shortcutsSheet && !els.shortcutsSheet.hidden) closeShortcutsSheet();
  else openShortcutsSheet();
});
els.shortcutsClose?.addEventListener("click", () => closeShortcutsSheet());
els.idleNoteNew?.addEventListener("click", () => void startIdleNote());
els.idleDocNew?.addEventListener("click", () => void startIdleDocument());
els.idleOpenSubjects?.addEventListener("click", () => {
  els.focoIdleSubjects?.classList.toggle("is-open");
});
els.idleOpenLibrary?.addEventListener("click", () => setIdlePane("library"));
document.getElementById("foco-idle-mobile-tabs")?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-idle-pane]");
  if (!btn) return;
  setIdlePane(btn.getAttribute("data-idle-pane"));
});
els.focoIdleSubjectList?.addEventListener("click", (event) => {
  const id = event.target.closest("[data-idle-timer]")?.getAttribute("data-idle-timer");
  if (id) void selectIdleSubject(id);
});
els.focoIdleTopics?.addEventListener("click", (event) => {
  const id = event.target.closest("[data-idle-topic]")?.getAttribute("data-idle-topic");
  if (!id) return;
  saveActiveTopicId(id);
  renderFocoIdle();
});
els.focoIdleLibraryList?.addEventListener("click", async (event) => {
  if (consumeContextClick(event)) return;
  if (event.target.closest(".ctx-menu-trigger")) return;
  const noteId = event.target.closest("[data-idle-note-id]")?.getAttribute("data-idle-note-id");
  if (noteId) {
    const note = notesCache.find((row) => row.id === noteId);
    if (!note) return;
    await openNotes({ preferActiveTimer: true });
    await startNoteEditor(note);
    return;
  }
  const docId = event.target.closest("[data-idle-document-id]")?.getAttribute("data-idle-document-id");
  if (docId) {
    const doc = documentsCache.find((row) => row.id === docId);
    if (!doc) return;
    await openDocuments();
    await startDocumentEditor(doc);
  }
});
document.addEventListener("click", (event) => {
  if (!sessionPlanCustomOpen) return;
  const wrap = document.querySelector(".foco-idle-custom-wrap");
  if (wrap && event.target instanceof Node && wrap.contains(event.target)) return;
  sessionPlanCustomOpen = false;
  renderSessionPlan();
});
els.stageRunSubjects?.addEventListener("click", () => openSubjectsRail());
els.stageNextStart?.addEventListener("click", async () => {
  const id = els.stageNext?.dataset.scheduledId;
  if (id) await startScheduledSession(id);
});

els.sessionPlanPresets?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-session-preset]");
  if (!btn) return;
  const preset = SESSION_PRESETS.find((p) => p.id === btn.getAttribute("data-session-preset"));
  if (!preset) return;
  applySessionPlan(preset, { reset: true });
});

els.sessionPlanRecent?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-session-recent]");
  if (!btn) return;
  applySessionPlan(
    {
      id: btn.getAttribute("data-session-recent"),
      focus: btn.getAttribute("data-focus"),
      shortBreak: btn.getAttribute("data-break"),
      longBreak: btn.getAttribute("data-long"),
      sessionsUntilLong: btn.getAttribute("data-cycles"),
      noBreak: btn.getAttribute("data-nobreak") === "1",
      custom: true,
    },
    { reset: true }
  );
});

els.sessionPlanCustomToggle?.addEventListener("click", () => {
  sessionPlanCustomOpen = !sessionPlanCustomOpen;
  renderSessionPlan();
});

els.sessionPlanNoBreak?.addEventListener("change", () => {
  const next = readCustomSessionPlanFromForm();
  fillSessionPlanCustomForm(next);
});

els.sessionPlanApply?.addEventListener("click", () => {
  applySessionPlan(readCustomSessionPlanFromForm(), { reset: true, remember: true });
  sessionPlanCustomOpen = false;
  renderSessionPlan();
});
els.timerNewRail?.addEventListener("click", async () => {
  openSubjectsRail();
  await openNotes();
  setSideTab("timers");
  startTimerEditor(null);
});
els.subjectsFilter?.addEventListener("input", () => {
  subjectsPage = 0;
  renderSubjectsRail();
});
els.subjectsList?.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const quickId = target.closest("[data-quick-timer]")?.getAttribute("data-quick-timer");
  if (quickId) {
    await selectActiveTimer(quickId, { reset: true, applySettings: true });
    if (!running) start();
    renderSubjectsRail();
    renderStudyStage();
    return;
  }
  const id = target.closest("[data-select-timer]")?.getAttribute("data-select-timer");
  if (!id) return;
  await selectActiveTimer(id, { reset: true, applySettings: true });
  renderSubjectsRail();
  renderStudyStage();
});
document.getElementById("subjects-page-prev")?.addEventListener("click", () => {
  subjectsPage = Math.max(0, subjectsPage - 1);
  renderSubjectsRail();
});
document.getElementById("subjects-page-next")?.addEventListener("click", () => {
  subjectsPage += 1;
  renderSubjectsRail();
});
els.tabbarFoco?.addEventListener("click", () => {
  editalPanelApi?.close();
  closeAgenda();
  closeNotes();
  closeSubjectsRail();
  syncChromeNav("foco");
});
els.tabbarAgenda?.addEventListener("click", () => {
  closeNotes();
  closeSubjectsRail();
  openAgenda();
});
els.tabbarMaterias?.addEventListener("click", () => {
  closeAgenda();
  closeNotes();
  openSubjectsRail();
  setMobileTab("materias");
});
els.tabbarNotas?.addEventListener("click", async () => {
  closeAgenda();
  closeSubjectsRail();
  await openNotes();
  setSideTab("notes");
  setMobileTab("notas");
  setPrimaryNav("notas");
});
els.tabbarDocs?.addEventListener("click", async () => {
  closeAgenda();
  closeSubjectsRail();
  await openDocuments();
  setMobileTab("documentos");
  setPrimaryNav("documentos");
});
els.taskLabel?.addEventListener("input", () => {
  if (running) renderStudyStage();
});
els.themeToggle?.addEventListener("click", () => {
  theme = theme === "dark" ? "light" : "dark";
  localStorage.setItem(STORAGE_THEME, theme);
  applyTheme();
  updateAtmosphere();
});
document.getElementById("btn-mobile-theme")?.addEventListener("click", () => {
  theme = theme === "dark" ? "light" : "dark";
  localStorage.setItem(STORAGE_THEME, theme);
  applyTheme();
  updateAtmosphere();
  closeAccountMenu();
});
els.themePresets?.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const id = target.getAttribute("data-theme-preset");
  if (!id) return;
  const preset = THEME_PRESETS.find((p) => p.id === id);
  if (!preset) return;
  commitThemeColors({ preset: preset.id, primary: preset.primary, secondary: preset.secondary });
});
els.settingAccentPrimary?.addEventListener("input", () => {
  commitThemeColors({
    preset: null,
    primary: els.settingAccentPrimary.value,
    secondary: els.settingAccentSecondary?.value || themeColors.secondary,
  });
});
els.settingAccentSecondary?.addEventListener("input", () => {
  commitThemeColors({
    preset: null,
    primary: els.settingAccentPrimary?.value || themeColors.primary,
    secondary: els.settingAccentSecondary.value,
  });
});
wireNeuMenu("#setting-locale-wrap", {
  input: els.settingLocale,
  btn: els.settingLocaleBtn,
  menu: els.settingLocaleMenu,
  refill: () => fillAppearanceForm(),
  onChange: (value) => applyLocale(value || "pt-BR"),
});
wireNeuMenu("#setting-focus-sound-wrap", {
  input: els.settingFocusSound,
  btn: els.settingFocusSoundBtn,
  menu: els.settingFocusSoundMenu,
  refill: () => populateSoundSelects(),
});
wireNeuMenu("#setting-break-sound-wrap", {
  input: els.settingBreakSound,
  btn: els.settingBreakSoundBtn,
  menu: els.settingBreakSoundMenu,
  refill: () => populateSoundSelects(),
});
wireNeuMenu("#setting-vibrate-pattern-wrap", {
  input: els.settingVibratePattern,
  btn: els.settingVibratePatternBtn,
  menu: els.settingVibratePatternMenu,
  refill: () => populateSoundSelects(),
});
wireNeuMenu("#note-session-wrap", {
  input: els.noteSession,
  btn: els.noteSessionBtn,
  menu: els.noteSessionMenu,
  refill: () => fillNoteSessionOptions(els.noteSession?.value || ""),
  onChange: () => scheduleNoteAutosave(),
});
wireNeuMenu("#note-timer-wrap", {
  input: els.noteTimer,
  btn: els.noteTimerBtn,
  menu: els.noteTimerMenu,
  refill: () => fillNoteTimerOptions(els.noteTimer?.value || ""),
  onChange: () => scheduleNoteAutosave(),
});
wireNeuMenu("#document-timer-wrap", {
  input: els.documentTimer,
  btn: els.documentTimerBtn,
  menu: els.documentTimerMenu,
  refill: () => fillDocumentTimerOptions(els.documentTimer?.value || ""),
  onChange: () => scheduleDocumentAutosave(),
});
wireNeuMenu("#schedule-timer-wrap", {
  input: els.scheduleTimer,
  btn: els.scheduleTimerBtn,
  menu: els.scheduleTimerMenu,
  refill: () => fillScheduleSelects(els.scheduleTimer?.value || "", els.scheduleNote?.value || ""),
});
wireNeuMenu("#schedule-note-wrap", {
  input: els.scheduleNote,
  btn: els.scheduleNoteBtn,
  menu: els.scheduleNoteMenu,
  refill: () => fillScheduleSelects(els.scheduleTimer?.value || "", els.scheduleNote?.value || ""),
});
wireNeuMenu("#timer-icon-wrap", {
  input: els.timerIcon,
  btn: els.timerIconBtn,
  menu: els.timerIconMenu,
  refill: () =>
    syncNeuMenu(
      els.timerIcon,
      els.timerIconBtn,
      els.timerIconMenu,
      timerIconItems(),
      els.timerIcon?.value || "circle"
    ),
});
document.getElementById("btn-mobile-history")?.addEventListener("click", () => {
  closeAccountMenu();
  openHistory();
});
els.settingsOpen?.addEventListener("click", openSettings);
els.settingsClose.addEventListener("click", closeSettings);
document.querySelectorAll("[data-settings-section]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.getAttribute("data-settings-section");
    document.querySelectorAll("[data-settings-section]").forEach((b) => b.classList.toggle("is-active", b === btn));
    document.querySelectorAll("[data-settings-panel]").forEach((panel) => {
      const on = panel.getAttribute("data-settings-panel") === id;
      panel.hidden = !on;
      panel.classList.toggle("is-active", on);
    });
  });
});
function setPrimaryNav(view) {
  document.querySelectorAll(".nav-seg").forEach((btn) => {
    const on = btn.getAttribute("data-nav") === view;
    btn.classList.toggle("is-active", on);
    if (on) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
}
els.navFoco?.addEventListener("click", () => {
  editalPanelApi?.close();
  closeAgenda();
  closeNotes();
  closeSubjectsRail();
  syncChromeNav("foco");
});

els.notesListsToggle?.addEventListener("click", () => {
  setListsDrawer(!document.body.classList.contains("lists-drawer-open"));
});
els.notesMetaToggle?.addEventListener("click", () => {
  setMetaDrawer(!document.body.classList.contains("meta-drawer-open"));
});
els.editorFocusToggle?.addEventListener("click", () => toggleEditorFocus());
els.editorFocusExit?.addEventListener("click", () => setEditorFocus(false));
els.notesShortcutsHelp?.addEventListener("click", () => {
  if (!els.noteEditorHint) return;
  const show = els.noteEditorHint.hidden;
  els.noteEditorHint.hidden = !show;
});

els.historyOpen?.addEventListener("click", () => openHistory());
els.historyClose.addEventListener("click", closeHistory);

const STORAGE_STAGE_NOTE_COL = "pomodoro.stageNoteWidth.v1";
const STORAGE_WRITING_FOCUS = "pomodoro.writingFocus.v1";

function syncWritingFocusButton() {
  const on = document.body.classList.contains("writing-focus");
  if (els.stageWritingFocus) {
    els.stageWritingFocus.setAttribute("aria-pressed", String(on));
    const label = on ? t("stage.writingFocusExit") : t("stage.writingFocus");
    els.stageWritingFocus.setAttribute("aria-label", label);
    els.stageWritingFocus.setAttribute("title", label);
    els.stageWritingFocus.setAttribute(
      "data-i18n-aria-label",
      on ? "stage.writingFocusExit" : "stage.writingFocus"
    );
  }
  if (els.stageSplitter) els.stageSplitter.hidden = on || window.matchMedia("(max-width: 1099px)").matches;
}

function setWritingFocus(on) {
  void flushAllEditors();
  document.body.classList.toggle("writing-focus", Boolean(on));
  try {
    localStorage.setItem(STORAGE_WRITING_FOCUS, on ? "1" : "0");
  } catch {
    /* ignore */
  }
  syncWritingFocusButton();
}

function loadStageNoteColumn() {
  try {
    const raw = localStorage.getItem(STORAGE_STAGE_NOTE_COL);
    if (!raw) return;
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 18 && n <= 72) {
      document.documentElement.style.setProperty("--stage-note-col", `${n}rem`);
    }
  } catch {
    /* ignore */
  }
}

function bindStageSplitter() {
  const split = els.stageSplitter;
  const stage = document.getElementById("stage-running");
  if (!split || !stage) return;
  let dragging = false;
  const onMove = (ev) => {
    if (!dragging) return;
    const rect = stage.getBoundingClientRect();
    const x = (ev.clientX ?? ev.touches?.[0]?.clientX ?? 0) - rect.left;
    const rem = Math.min(72, Math.max(18, x / 16));
    document.documentElement.style.setProperty("--stage-note-col", `${rem}rem`);
    try {
      localStorage.setItem(STORAGE_STAGE_NOTE_COL, String(Math.round(rem * 10) / 10));
    } catch {
      /* ignore */
    }
  };
  const stop = () => {
    dragging = false;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", stop);
  };
  split.addEventListener("pointerdown", (ev) => {
    if (document.body.classList.contains("writing-focus")) return;
    dragging = true;
    split.setPointerCapture?.(ev.pointerId);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", stop);
  });
}

els.stageWritingFocus?.addEventListener("click", () => {
  setWritingFocus(!document.body.classList.contains("writing-focus"));
});

els.stageNoteEdit?.addEventListener("click", async () => {
  const existing = resolveSessionNote();
  if (stageNoteEditing) {
    // Save inline session note from the stage textarea.
    const body = els.stageRunNoteEditor?.value || "";
    const now = nowIso();
    const record = {
      id: existing?.id || stageNoteDraftId || createId(),
      sessionId: lastLoggedSessionId || null,
      timerId: activeTimerId || null,
      title: existing?.title || els.stageRunSubject?.textContent || t("stage.note"),
      body,
      links: existing?.links || [],
      pinned: true,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      deletedAt: null,
    };
    await putNote(record);
    await refreshCaches();
    stageNoteEditing = false;
    stageNoteDraftId = record.id;
    renderStudyStage();
    scheduleSync();
    return;
  }
  stageNoteEditing = true;
  renderStageNotePanel(existing);
  els.stageRunNoteEditor?.focus();
});
els.accountOpen.addEventListener("click", () => openAuthModal());
els.accountMenuBtn.addEventListener("click", () => {
  if (els.accountMenu.hidden) openAccountMenu();
  else closeAccountMenu();
});
els.authClose.addEventListener("click", () => closeAuthModal());
els.notesOpen.addEventListener("click", () => toggleNotes());
els.docsOpen?.addEventListener("click", async () => {
  if (!els.notesPanel.hidden && sideTab === "documents") closeNotes();
  else await openDocuments();
});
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
  if (event.target.closest("button") && event.currentTarget !== event.target) return;
  unlockAudio();
  if (!running) {
    toggle();
    return;
  }
  ambientExpanded = !ambientExpanded;
  els.timerWrap?.classList.toggle("is-expanded", ambientExpanded);
});
els.panelOverlay.addEventListener("click", () => {
  if (!els.authModal.hidden) closeAuthModal();
  else if (!els.privacyModal.hidden) closePrivacy();
  else if (els.dadosModal && !els.dadosModal.hidden) closeDadosPanel();
  else if (els.agendaPanel && !els.agendaPanel.hidden) closeAgenda();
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
if (els.dadosModal) {
  dadosPanel = bindDadosPanel({
    modal: els.dadosModal,
    getExisting: () => ({
      sessions: sessionsCache,
      notes: notesCache,
      timers: timersCache,
      documents: documentsCache,
      scheduled: scheduledCache,
    }),
    onExport: (groupId, formatId, exportOpts) => exportDadosGroup(groupId, formatId, exportOpts),
    onImport: (parsed, mode, importOpts) => applyDadosImport(parsed, mode, importOpts),
    onClose: () => syncOverlay(),
    showToast,
  });
}
els.dadosOpen?.addEventListener("click", () => openDadosPanel());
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
          t("auth.createdConfirm"),
          { tone: "success" }
        );
        showToast(t("auth.confirmEmailToast"), { tone: "success" });
        setAuthMode("signin");
        return;
      }
      showToast(t("auth.createdWelcome"), { tone: "success" });
    } else {
      await signInWithPassword(email, password);
      showToast(t("auth.signedIn"), { tone: "success" });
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
    setStatus(els.authMagicStatus, t("auth.magicSentStatus"), { tone: "success" });
    showToast(t("auth.magicSentToast"), { tone: "success" });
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
      t("auth.resetSentStatus"),
      { tone: "success" }
    );
    showToast(t("auth.resetSentToast"), { tone: "success" });
  } catch (err) {
    setStatus(els.authForgotStatus, friendlyAuthError(err), { tone: "error" });
  }
});

els.authRecoveryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setStatus(els.authRecoveryStatus, "");
  try {
    await updatePassword(els.authNewPassword.value);
    setStatus(els.authRecoveryStatus, t("auth.passwordUpdated"), { tone: "success" });
    showToast(t("auth.passwordResetOk"), { tone: "success" });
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
  await flushAllEditors();
  await signOut();
  currentUser = null;
  renderAccount();
  showToast(t("auth.signedOut"), { tone: "info" });
});
els.btnSyncNow.addEventListener("click", () => {
  closeAccountMenu();
  doSync();
});
els.btnUploadLocal.addEventListener("click", async () => {
  closeAccountMenu();
  try {
    const result = await uploadAllLocal({ settings: { ...settings, _updatedAt: settingsUpdatedAt } });
    showToast(t("auth.uploaded", { sessions: result.sessions, notes: result.notes }), { tone: "success" });
    renderAccount();
  } catch (err) {
    showToast(friendlyAuthError(err), { tone: "error" });
  }
});

const startNewNoteFromChrome = () => {
  const filterId = resolvedNotesFilterTimerId();
  const timerId =
    filterId && filterId !== "__none__" ? filterId : activeTimerId || null;
  startNoteEditor({ sessionId: lastLoggedSessionId, timerId });
};
els.noteNew.addEventListener("click", startNewNoteFromChrome);
els.noteNewHeader?.addEventListener("click", startNewNoteFromChrome);
els.noteCancel.addEventListener("click", async () => {
  if (noteDirty) {
    const ok = window.confirm(t("save.undoConfirm"));
    if (!ok) return;
    if (noteBaseline) {
      els.noteTitle.value = noteBaseline.title || "";
      els.notePinned.checked = Boolean(noteBaseline.pinned);
      fillNoteSessionOptions(noteBaseline.sessionId || "");
      fillNoteTimerOptions(noteBaseline.timerId || "");
      noteDraft.links = normalizeLinks(noteBaseline.links || []);
      renderNoteLinksEditor();
      try {
        await mountNotesEditor({
          element: els.noteEditorMount,
          toolbar: els.noteToolbar,
          rawToggle: els.noteRawToggle,
          rawArea: els.noteRawMarkdown,
          initialMarkdown: noteBaseline.body || "",
          enableMath: Boolean(settings.latex),
          statusEl: els.noteImageStatus,
          onChange: () => scheduleNoteAutosave(),
        });
      } catch (err) {
        console.error(err);
        if (els.noteRawMarkdown) els.noteRawMarkdown.value = noteBaseline.body || "";
      }
      noteDirty = false;
      setSaveStatus("saved");
      return;
    }
  }
  await hideNoteEditor();
});
els.noteEditor.addEventListener("submit", (event) => saveNote(event));
els.noteDelete.addEventListener("click", () => deleteCurrentNote());
els.notesSearch.addEventListener("input", renderNotesList);
els.notesTimerFilterBtn?.addEventListener("click", () => {
  if (!els.notesTimerFilterMenu) return;
  const open = els.notesTimerFilterMenu.hidden;
  fillNotesTimerFilterOptions();
  els.notesTimerFilterMenu.hidden = !open;
  els.notesTimerFilterBtn.setAttribute("aria-expanded", String(open));
});
els.notesTimerFilterMenu?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-filter-value]");
  if (!btn) return;
  persistNotesTimerFilter(btn.getAttribute("data-filter-value") || "");
  fillNotesTimerFilterOptions();
  renderNotesList();
});
document.addEventListener("click", (event) => {
  if (!els.notesTimerFilterMenu || els.notesTimerFilterMenu.hidden) return;
  if (event.target.closest("#notes-timer-filter-wrap")) return;
  els.notesTimerFilterMenu.hidden = true;
  els.notesTimerFilterBtn?.setAttribute("aria-expanded", "false");
});
els.notesEditorBack?.addEventListener("click", () => {
  hideNoteEditor();
});
els.documentsEditorBack?.addEventListener("click", () => {
  hideDocumentEditor();
});
els.notesExportPdf?.addEventListener("click", async () => {
  await exportNotesAsPdf(currentFilteredNotes(), t("notes.exportFiltered"));
});
els.noteExportPdf?.addEventListener("click", async () => {
  const title = els.noteTitle?.value?.trim() || t("stage.noteFallback");
  const body = getMarkdown() || els.noteRawMarkdown?.value || "";
  const timerId = els.noteTimer?.value || activeTimerId || null;
  await exportNotesAsPdf(
    [
      {
        id: noteDraft.id || "draft",
        title,
        body,
        timerId,
        links: noteDraft.links || [],
        pinned: Boolean(els.notePinned?.checked),
      },
    ],
    title
  );
});
els.stageNoteOpenPanel?.addEventListener("click", () => {
  void openNotes({ preferActiveTimer: true });
});
els.landingStart?.addEventListener("click", () => showApp({ mark: true }));
els.landingStartFinal?.addEventListener("click", () => showApp({ mark: true }));
els.landingTheme?.addEventListener("click", () => els.themeToggle?.click());
els.landingLocales.forEach((btn) => {
  btn.addEventListener("click", () => applyLocale(btn.dataset.landingLocale));
});
els.landingEnter?.addEventListener("click", () => {
  showApp({ mark: true });
  openAuthModal({ view: "main", mode: "signin" });
});
els.landingLogin?.addEventListener("click", () => {
  showApp({ mark: true });
  openAuthModal({ view: "main", mode: "signin" });
});
els.landingAccount?.addEventListener("click", () => {
  if (!currentUser) {
    showApp({ mark: true });
    openAuthModal({ view: "main", mode: "signin" });
    return;
  }
  showApp({ mark: true });
  openAccountMenu();
});
els.btnAccountSettings?.addEventListener("click", () => {
  closeAccountMenu();
  openSettings();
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

async function copyText(value) {
  const text = String(value || "");
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function wikiLinkForTitle(title) {
  return `[[${String(title || "").trim() || t("notes.untitled")}]]`;
}

function noteMenuItems(note) {
  return [
    { id: "open", label: t("ctx.open"), shortcut: "Enter" },
    { id: "rename", label: t("ctx.rename"), shortcut: "F2" },
    { id: "duplicate", label: t("ctx.duplicate"), shortcut: "Ctrl+D" },
    { id: "pin", label: note?.pinned ? t("ctx.unpin") : t("ctx.pin") },
    { id: "moveUp", label: t("ctx.moveUp"), shortcut: "Alt+↑" },
    { id: "moveDown", label: t("ctx.moveDown"), shortcut: "Alt+↓" },
    { id: "copyWiki", label: t("ctx.copyWiki") },
    { id: "exportMd", label: t("ctx.exportMd") },
    { id: "exportPdf", label: t("ctx.exportPdf") },
    { id: "reading", label: t("ctx.reading") },
    { separator: true, id: "sep-del" },
    { id: "delete", label: t("ctx.delete"), shortcut: "Del", danger: true },
  ];
}

function sessionMenuItems() {
  return [
    { id: "startNow", label: t("ctx.startNow") },
    { id: "edit", label: t("ctx.edit") },
    { id: "duplicate", label: t("ctx.duplicate") },
    { id: "reschedule", label: t("ctx.reschedule") },
    { separator: true, id: "sep-del" },
    { id: "delete", label: t("ctx.delete"), danger: true },
  ];
}

function eventMenuItems(block) {
  const items = [{ id: "createHere", label: t("ctx.createHere") }];
  if (block?.source === "gcal" && block.htmlLink) {
    items.push({ id: "openGcal", label: t("ctx.openGcal") });
  }
  return items;
}

function linkMenuItems() {
  return [
    { id: "open", label: t("ctx.open") },
    { id: "copy", label: t("ctx.copy"), shortcut: "Ctrl+C" },
    { id: "edit", label: t("ctx.edit") },
  ];
}

function editorMenuItems() {
  return [
    { id: "cut", label: t("ctx.cut"), shortcut: "Ctrl+X" },
    { id: "copy", label: t("ctx.copy"), shortcut: "Ctrl+C" },
    { id: "paste", label: t("ctx.paste"), shortcut: "Ctrl+V" },
    { id: "pastePlain", label: t("ctx.pastePlain"), shortcut: "Ctrl+Shift+V" },
    { separator: true, id: "sep-fmt" },
    { id: "bold", label: t("ctx.bold"), shortcut: "Ctrl+B" },
    { id: "italic", label: t("ctx.italic"), shortcut: "Ctrl+I" },
    { id: "link", label: t("ctx.link"), shortcut: "Ctrl+K" },
    { id: "toLatex", label: t("ctx.toLatex") },
  ];
}

async function deleteNoteWithUndo(id) {
  const snapshot = (await getNote(id)) || notesCache.find((n) => n.id === id);
  if (!snapshot) return;
  await deleteNote(id);
  await refreshCaches();
  if (noteDraft.id === id) await hideNoteEditor();
  renderNotesList();
  scheduleSync();
  showToast(t("ctx.deletedNote"), {
    actionLabel: t("ctx.undo"),
    duration: 7000,
    onAction: async () => {
      await putNote({ ...snapshot, deletedAt: null, updatedAt: nowIso() });
      await refreshCaches();
      renderNotesList();
      scheduleSync();
      showToast(t("ctx.restored"), { tone: "success" });
    },
  });
}

async function deleteDocumentWithUndo(id) {
  const snapshot = (await getDocument(id)) || documentsCache.find((d) => d.id === id);
  if (!snapshot) return;
  await deleteDocument(id);
  await refreshCaches();
  if (documentDraft.id === id) await hideDocumentEditor();
  renderDocumentsList();
  scheduleSync();
  showToast(t("ctx.deletedDoc"), {
    actionLabel: t("ctx.undo"),
    duration: 7000,
    onAction: async () => {
      await putDocument({ ...snapshot, deletedAt: null, updatedAt: nowIso() });
      await refreshCaches();
      renderDocumentsList();
      scheduleSync();
      showToast(t("ctx.restored"), { tone: "success" });
    },
  });
}

async function deleteScheduledWithUndo(id) {
  const snapshot = (await getScheduledSession(id)) || scheduledCache.find((s) => s.id === id);
  if (!snapshot) return;
  await deleteScheduled(id);
  scheduledCache = await getAllScheduled();
  if (!els.agendaPanel.hidden) await renderAgenda();
  renderStudyStage();
  showToast(t("ctx.deletedSession"), {
    actionLabel: t("ctx.undo"),
    duration: 7000,
    onAction: async () => {
      await putScheduled({ ...snapshot, deletedAt: null, updatedAt: nowIso() });
      scheduledCache = await getAllScheduled();
      if (!els.agendaPanel.hidden) await renderAgenda();
      renderStudyStage();
      showToast(t("ctx.restored"), { tone: "success" });
    },
  });
}

async function renameRecord(kind, record) {
  const next = await uiPrompt({
    title: t("ctx.rename"),
    message: t("ctx.renamePrompt"),
    defaultValue: record.title || "",
  });
  if (next == null) return;
  const title = String(next).trim();
  if (!title) return;
  if (kind === "note") {
    await putNote({ ...record, title, updatedAt: nowIso() });
    await refreshCaches();
    renderNotesList();
  } else {
    await putDocument({ ...record, title, updatedAt: nowIso() });
    await refreshCaches();
    renderDocumentsList();
  }
  scheduleSync();
}

async function duplicateRecord(kind, record) {
  const now = nowIso();
  const copy = {
    ...record,
    id: createId(),
    title: `${record.title || ""} (${t("ctx.copySuffix")})`.trim(),
    pinned: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  if (kind === "note") {
    await putNote(copy);
    await refreshCaches();
    renderNotesList();
  } else {
    await putDocument(copy);
    await refreshCaches();
    renderDocumentsList();
  }
  scheduleSync();
  showToast(t("ctx.duplicated"), { tone: "success" });
}

async function togglePinRecord(kind, record) {
  const pinned = !record.pinned;
  if (kind === "note") {
    await putNote({ ...record, pinned, updatedAt: nowIso() });
    await refreshCaches();
    renderNotesList();
  } else {
    await putDocument({ ...record, pinned, updatedAt: nowIso() });
    await refreshCaches();
    renderDocumentsList();
  }
  scheduleSync();
  showToast(pinned ? t("ctx.pinned") : t("ctx.unpinned"), { tone: "success" });
}

function orderedGroup(kind, record) {
  const rows = kind === "note" ? currentFilteredNotes() : currentFilteredDocuments();
  const same = rows.filter((row) => (row.timerId || "") === (record.timerId || ""));
  return same;
}

async function moveRecord(kind, record, direction) {
  const group = orderedGroup(kind, record);
  const index = group.findIndex((row) => row.id === record.id);
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || swapWith < 0 || swapWith >= group.length) return;
  const stamped = group.map((row, i) => ({ ...row, sortOrder: Number.isFinite(Number(row.sortOrder)) ? Number(row.sortOrder) : i }));
  const a = stamped[index];
  const b = stamped[swapWith];
  const aOrder = a.sortOrder;
  const bOrder = b.sortOrder;
  if (kind === "note") {
    await putNotes([
      { ...a, sortOrder: bOrder, updatedAt: nowIso() },
      { ...b, sortOrder: aOrder, updatedAt: nowIso() },
    ]);
    await refreshCaches();
    renderNotesList();
  } else {
    await putDocument({ ...a, sortOrder: bOrder, updatedAt: nowIso() });
    await putDocument({ ...b, sortOrder: aOrder, updatedAt: nowIso() });
    await refreshCaches();
    renderDocumentsList();
  }
  scheduleSync();
  showToast(t("ctx.moved"), { tone: "success" });
}

function exportMarkdownFile(title, body) {
  const safe = String(title || "nota").replace(/[^\w\-]+/g, "-").slice(0, 40) || "nota";
  downloadBlob(`# ${title || ""}\n\n${body || ""}\n`, stampFilename(safe, "md"), "text/markdown;charset=utf-8");
}

async function handleNoteLikeAction(kind, id, action) {
  const record = kind === "note" ? notesCache.find((n) => n.id === id) : documentsCache.find((d) => d.id === id);
  if (!record) return;
  if (action === "open") {
    if (kind === "note") {
      await openNotes();
      await startNoteEditor(record);
    } else {
      await openDocuments();
      await startDocumentEditor(record);
      await setDocumentViewMode("edit");
    }
    return;
  }
  if (action === "rename") return renameRecord(kind, record);
  if (action === "duplicate") return duplicateRecord(kind, record);
  if (action === "pin") return togglePinRecord(kind, record);
  if (action === "moveUp") return moveRecord(kind, record, "up");
  if (action === "moveDown") return moveRecord(kind, record, "down");
  if (action === "copyWiki") {
    await copyText(wikiLinkForTitle(record.title));
    showToast(t("ctx.wikiCopied"), { tone: "success" });
    return;
  }
  if (action === "exportMd") {
    exportMarkdownFile(record.title, record.body);
    return;
  }
  if (action === "exportPdf") {
    if (kind === "note") await exportNotesAsPdf([record], record.title || t("notes.exportTitle"));
    else await exportNotesAsPdf([{ ...record, links: record.links || [] }], record.title || t("docs.untitled"));
    return;
  }
  if (action === "reading") {
    if (kind === "note") {
      await openNotes();
      await startNoteEditor(record, { reading: true });
    } else {
      await openDocuments();
      await startDocumentEditor(record);
      await setDocumentViewMode("read");
    }
    return;
  }
  if (action === "delete") {
    if (kind === "note") await deleteNoteWithUndo(id);
    else await deleteDocumentWithUndo(id);
  }
}

function openNoteLikeMenu(kind, record, x, y) {
  openContextMenu({
    x,
    y,
    items: noteMenuItems(record),
    ariaLabel: t("ctx.menu"),
    onSelect: (action) => void handleNoteLikeAction(kind, record.id, action),
  });
}

async function handleSessionAction(block, action, coords) {
  if (!block) return;
  if (action === "startNow" && block.source === "scheduled") {
    await startScheduledSession(block.id);
    closeAgenda();
    return;
  }
  if ((action === "edit" || action === "reschedule") && block.source === "scheduled") {
    openScheduleModal({ id: block.id });
    return;
  }
  if (action === "duplicate" && block.source === "scheduled") {
    const existing = scheduledCache.find((s) => s.id === block.id);
    if (!existing) return;
    const now = nowIso();
    await putScheduled({
      ...existing,
      id: createId(),
      title: `${existing.title || ""} (${t("ctx.copySuffix")})`.trim(),
      status: "planned",
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    scheduledCache = await getAllScheduled();
    await renderAgenda();
    showToast(t("ctx.duplicated"), { tone: "success" });
    return;
  }
  if (action === "delete" && block.source === "scheduled") {
    await deleteScheduledWithUndo(block.id);
    return;
  }
  if (action === "createHere") {
    const start = coords?.start instanceof Date ? coords.start : block.start instanceof Date ? block.start : new Date();
    const end = coords?.end instanceof Date ? coords.end : new Date(start.getTime() + defaultFocusMinutes() * 60000);
    openScheduleModal({ startsAt: start, endsAt: end });
    return;
  }
  if (action === "openGcal" && block.htmlLink) {
    window.open(block.htmlLink, "_blank", "noopener,noreferrer");
  }
}

function agendaSlotFromEvent(event, col) {
  if (!col) return { start: new Date(), end: new Date(Date.now() + defaultFocusMinutes() * 60000) };
  const dayStart = new Date(col.getAttribute("data-day"));
  const start = slotTimeFromPointer(dayStart, event.clientY || col.getBoundingClientRect().top + 40, col.getBoundingClientRect(), agendaHourRange);
  return { start, end: new Date(start.getTime() + defaultFocusMinutes() * 60000) };
}

function openAgendaContextMenu({ x, y, event, target }) {
  const trigger = target.closest?.(".ctx-menu-trigger");
  const host = (trigger || target).closest("[data-block-id], .agenda-day-col, .agenda-month-cell");
  if (!host) return;
  const blockId = host.getAttribute("data-block-id") || host.closest("[data-block-id]")?.getAttribute("data-block-id");
  if (blockId) {
    const block = agendaBlocks.find((b) => b.id === blockId);
    if (!block) return;
    const items = block.source === "scheduled" ? sessionMenuItems() : eventMenuItems(block);
    const col = host.closest(".agenda-day-col");
    const slot = agendaSlotFromEvent(event, col);
    openContextMenu({
      x,
      y,
      items,
      onSelect: (action) => void handleSessionAction(block, action, slot),
    });
    return;
  }
  const dayHost = host.closest(".agenda-day-col, .agenda-month-cell") || host;
  const slot =
    dayHost.classList.contains("agenda-day-col")
      ? agendaSlotFromEvent(event, dayHost)
      : {
          start: new Date(new Date(dayHost.getAttribute("data-day")).setHours(9, 0, 0, 0)),
          end: new Date(new Date(dayHost.getAttribute("data-day")).setHours(9, 0, 0, 0) + defaultFocusMinutes() * 60000),
        };
  openContextMenu({
    x,
    y,
    items: eventMenuItems(null),
    onSelect: (action) => void handleSessionAction({ start: slot.start, source: "slot" }, action, slot),
  });
}

function linkFromTarget(target) {
  if (!(target instanceof Element)) return null;
  const wiki = target.closest("a.wiki-link, .wiki-link, .wiki-embed");
  if (wiki) {
    return {
      kind: "wiki",
      href: wiki.getAttribute("href") || "",
      wikiKind: wiki.getAttribute("data-wiki-kind"),
      wikiId: wiki.getAttribute("data-wiki-id"),
      el: wiki,
    };
  }
  const anchor = target.closest("a[href]");
  if (anchor) return { kind: "http", href: anchor.getAttribute("href") || "", el: anchor };
  const row = target.closest(".note-link-row");
  const rowLink = row?.querySelector("a[href]");
  if (rowLink) return { kind: "http", href: rowLink.getAttribute("href") || "", el: rowLink, index: [...(els.noteLinksList?.children || [])].indexOf(row) };
  return null;
}

async function handleLinkAction(link, action) {
  if (!link) return;
  if (action === "open") {
    if (link.kind === "wiki" && link.wikiKind && link.wikiId) {
      await openWikiTarget(link.wikiKind, link.wikiId);
      return;
    }
    if (link.href) window.open(link.href, "_blank", "noopener,noreferrer");
    return;
  }
  if (action === "copy") {
    const value = link.kind === "wiki" ? wikiLinkForTitle(link.el?.textContent || "") : link.href;
    await copyText(value);
    showToast(t("ctx.linkCopied"), { tone: "success" });
    return;
  }
  if (action === "edit") {
    if (getNotesEditor()) {
      await setEditorLinkFromPrompt();
      return;
    }
    if (typeof link.index === "number" && noteDraft.links[link.index]) {
      const next = await uiPrompt({
        title: t("ctx.edit"),
        message: t("notes.linkUrl"),
        defaultValue: noteDraft.links[link.index].url,
      });
      if (next && isSafeHttpUrl(next)) {
        noteDraft.links[link.index] = { ...noteDraft.links[link.index], url: next };
        renderNoteLinksEditor();
      }
    }
  }
}

async function handleEditorAction(action) {
  if (action === "cut") runNotesEditorCommand("cut");
  else if (action === "copy") runNotesEditorCommand("copy");
  else if (action === "paste") await pasteIntoNotesEditor({ plain: false });
  else if (action === "pastePlain") await pasteIntoNotesEditor({ plain: true });
  else if (action === "bold") runNotesEditorCommand("bold");
  else if (action === "italic") runNotesEditorCommand("italic");
  else if (action === "link") await setEditorLinkFromPrompt();
  else if (action === "toLatex") transformSelectionToLatex();
}

function openEditorOrLinkMenu({ x, y, event, target }) {
  const link = linkFromTarget(target);
  if (link) {
    openContextMenu({
      x,
      y,
      items: linkMenuItems(),
      onSelect: (action) => void handleLinkAction(link, action),
    });
    return;
  }
  openContextMenu({
    x,
    y,
    items: editorMenuItems(),
    onSelect: (action) => void handleEditorAction(action),
  });
}

function bindContextMenus() {
  if (els.focoIdleLibraryList) {
    attachContextOpeners(els.focoIdleLibraryList, {
      selector: "[data-idle-note-id], [data-idle-document-id]",
      onOpen: ({ x, y, target }) => {
        const noteId = target.closest("[data-idle-note-id]")?.getAttribute("data-idle-note-id");
        if (noteId) {
          const note = notesCache.find((n) => n.id === noteId);
          if (note) openNoteLikeMenu("note", note, x, y);
          return;
        }
        const docId = target.closest("[data-idle-document-id]")?.getAttribute("data-idle-document-id");
        const doc = documentsCache.find((d) => d.id === docId);
        if (doc) openNoteLikeMenu("document", doc, x, y);
      },
    });
  }
  if (els.notesList) {
    attachContextOpeners(els.notesList, {
      selector: "[data-note-id]",
      onOpen: ({ x, y, target }) => {
        const link = linkFromTarget(target);
        if (link) {
          openContextMenu({
            x,
            y,
            items: linkMenuItems(),
            onSelect: (action) => void handleLinkAction(link, action),
          });
          return;
        }
        const id = target.getAttribute("data-note-id") || target.closest("[data-note-id]")?.getAttribute("data-note-id");
        const note = notesCache.find((n) => n.id === id);
        if (note) openNoteLikeMenu("note", note, x, y);
      },
    });
  }
  if (els.documentsList) {
    attachContextOpeners(els.documentsList, {
      selector: "[data-document-id]",
      onOpen: ({ x, y, target }) => {
        const link = linkFromTarget(target);
        if (link) {
          openContextMenu({
            x,
            y,
            items: linkMenuItems(),
            onSelect: (action) => void handleLinkAction(link, action),
          });
          return;
        }
        const id = target.getAttribute("data-document-id") || target.closest("[data-document-id]")?.getAttribute("data-document-id");
        const doc = documentsCache.find((d) => d.id === id);
        if (doc) openNoteLikeMenu("document", doc, x, y);
      },
    });
  }
  if (els.agendaBoard) {
    attachContextOpeners(els.agendaBoard, {
      selector: "[data-block-id], .agenda-day-col, .agenda-month-cell, .ctx-menu-trigger",
      onOpen: (coords) => openAgendaContextMenu(coords),
    });
  }
  const editorHosts = [
    els.noteEditorMount,
    document.getElementById("document-editor-mount"),
    document.getElementById("document-preview-body"),
    els.noteLinksList,
    els.noteReadPreview,
    els.noteRawMarkdown,
    document.getElementById("stage-run-note-body"),
    document.getElementById("stage-run-note-editor"),
    document.getElementById("stage-run-links"),
  ].filter(Boolean);
  for (const host of editorHosts) {
    attachContextOpeners(host, {
      onOpen: (coords) => openEditorOrLinkMenu(coords),
    });
  }
  document.addEventListener("click", (event) => {
    const trigger = event.target instanceof Element ? event.target.closest(".ctx-menu-trigger") : null;
    if (!trigger) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = trigger.getBoundingClientRect();
    const noteCard = trigger.closest("[data-note-id], [data-idle-note-id]");
    if (noteCard) {
      const noteId = noteCard.getAttribute("data-note-id") || noteCard.getAttribute("data-idle-note-id");
      const note = notesCache.find((n) => n.id === noteId);
      if (note) openNoteLikeMenu("note", note, rect.left, rect.bottom + 4);
      return;
    }
    const docCard = trigger.closest("[data-document-id], [data-idle-document-id]");
    if (docCard) {
      const docId = docCard.getAttribute("data-document-id") || docCard.getAttribute("data-idle-document-id");
      const doc = documentsCache.find((d) => d.id === docId);
      if (doc) openNoteLikeMenu("document", doc, rect.left, rect.bottom + 4);
      return;
    }
    openAgendaContextMenu({ x: rect.left, y: rect.bottom + 4, event, target: trigger });
  });
}

bindContextMenus();

els.notesList.addEventListener("click", (event) => {
  if (consumeContextClick(event)) return;
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (target.closest(".ctx-menu-trigger")) return;
  const pdfId = target.getAttribute("data-pdf-note");
  if (pdfId) {
    const note = notesCache.find((n) => n.id === pdfId);
    if (note) void exportNotesAsPdf([note], note.title || t("stage.noteFallback"));
    return;
  }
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
    els.noteLinkError.textContent = t("notes.linkError");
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

els.tabTimers?.addEventListener("click", () => setSideTab("timers"));
els.tabNotes?.addEventListener("click", () => setSideTab("notes"));
els.tabDocuments?.addEventListener("click", () => setSideTab("documents"));
const startNewDocumentFromChrome = () => void startDocumentEditor({ timerId: activeTimerId || null });
els.documentNew?.addEventListener("click", startNewDocumentFromChrome);
els.documentNewHeader?.addEventListener("click", startNewDocumentFromChrome);
els.documentCancel?.addEventListener("click", () => {
  void hideDocumentEditor();
});
els.documentEditor?.addEventListener("submit", (event) => saveDocument(event));
els.documentDelete?.addEventListener("click", () => deleteCurrentDocument());
els.documentsSearch?.addEventListener("input", renderDocumentsList);
els.documentsTimerFilterBtn?.addEventListener("click", () => {
  if (!els.documentsTimerFilterMenu) return;
  const open = els.documentsTimerFilterMenu.hidden;
  fillDocumentsTimerFilterOptions();
  els.documentsTimerFilterMenu.hidden = !open;
  els.documentsTimerFilterBtn.setAttribute("aria-expanded", String(open));
});
els.documentsTimerFilterMenu?.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-docs-filter-value]");
  if (!btn) return;
  documentsTimerFilter = btn.getAttribute("data-docs-filter-value") || "";
  fillDocumentsTimerFilterOptions();
  renderDocumentsList();
});
document.addEventListener("click", (event) => {
  if (!els.documentsTimerFilterMenu || els.documentsTimerFilterMenu.hidden) return;
  if (event.target.closest("#documents-timer-filter-wrap")) return;
  els.documentsTimerFilterMenu.hidden = true;
  els.documentsTimerFilterBtn?.setAttribute("aria-expanded", "false");
});
els.noteRawMarkdown?.addEventListener("paste", (event) => {
  void handleEditorImagePaste(event, els.noteRawMarkdown, els.noteImageStatus);
});
els.noteRawMarkdown?.addEventListener("dragover", (event) => {
  if (event.dataTransfer?.types?.includes("Files")) event.preventDefault();
});
els.noteRawMarkdown?.addEventListener("drop", (event) => {
  void handleEditorImageDrop(event, els.noteRawMarkdown, els.noteImageStatus);
});
els.documentBody?.addEventListener("paste", (event) => {
  void handleEditorImagePaste(event, els.documentBody, els.documentImageStatus);
});
els.documentBody?.addEventListener("dragover", (event) => {
  if (event.dataTransfer?.types?.includes("Files")) event.preventDefault();
});
els.documentBody?.addEventListener("drop", (event) => {
  void handleEditorImageDrop(event, els.documentBody, els.documentImageStatus);
});
els.documentPreviewBody?.addEventListener("paste", (event) => {
  if (!els.documentBody) return;
  setDocumentViewMode("edit");
  void handleEditorImagePaste(event, els.documentBody, els.documentImageStatus);
});
els.documentPreviewBody?.addEventListener("dragover", (event) => {
  if (event.dataTransfer?.types?.includes("Files")) event.preventDefault();
});
els.documentPreviewBody?.addEventListener("drop", (event) => {
  if (!els.documentBody) return;
  setDocumentViewMode("edit");
  void handleEditorImageDrop(event, els.documentBody, els.documentImageStatus);
});
els.documentTitle?.addEventListener("input", () => scheduleDocumentAutosave());
els.documentBody?.addEventListener("input", () => {
  updateDocumentPreview();
  scheduleDocumentAutosave();
  const area = els.documentBody;
  const caret = area.selectionStart || 0;
  const before = area.value.slice(0, caret);
  const at = before.lastIndexOf("@");
  const br = before.lastIndexOf("[[");
  const trigger = Math.max(at, br);
  if (trigger < 0) {
    if (els.wikiSuggest) els.wikiSuggest.hidden = true;
    return;
  }
  const chunk = before.slice(trigger);
  if (chunk.includes("]]") || chunk.includes("\n")) {
    if (els.wikiSuggest) els.wikiSuggest.hidden = true;
    return;
  }
  const query = chunk.replace(/^(\[\[|@)/, "");
  showWikiSuggest(query, caret);
});
els.wikiSuggest?.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const title = target.getAttribute("data-wiki-insert");
  if (title) insertWikiSuggestion(title);
});
els.documentCopyBlock?.addEventListener("click", () => copyDocumentPermalink());
els.documentsList?.addEventListener("click", (event) => {
  if (consumeContextClick(event)) return;
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (target.closest(".ctx-menu-trigger")) return;
  const id = target.getAttribute("data-edit-document");
  if (!id) return;
  const doc = documentsCache.find((d) => d.id === id);
  if (doc) void startDocumentEditor(doc);
});
els.documentBacklinksList?.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const key = target.getAttribute("data-open-wiki");
  if (!key) return;
  const [kind, id] = key.split(":");
  if (kind && id) void openWikiTarget(kind, id);
});
els.documentUpload?.addEventListener("change", async () => {
  const file = els.documentUpload.files?.[0];
  if (!file) return;
  try {
    const parsed = await readMarkdownFile(file);
    await putDocument({
      id: parsed.id || createId(),
      title: parsed.title,
      body: parsed.body,
      filename: parsed.filename,
      timerId: parsed.timerId || activeTimerId || null,
      annotations: [],
      links: [],
      createdAt: nowIso(),
      updatedAt: nowIso(),
      deletedAt: null,
    });
    await refreshCaches();
    renderDocumentsList();
    scheduleSync();
    showToast(t("docs.imported"), { tone: "success" });
  } catch (err) {
    showToast(err instanceof Error ? err.message : t("docs.readFail"), { tone: "error" });
  } finally {
    els.documentUpload.value = "";
  }
});
els.documentsExportZip?.addEventListener("click", async () => {
  await refreshCaches();
  try {
    const blob = await exportObsidianZip(documentsCache, { notes: notesCache, includeNotes: true });
    downloadBlob(blob, stampFilename("sos-obsidian", "zip"), "application/zip");
  } catch (err) {
    showToast(err instanceof Error ? err.message : t("docs.exportZipFail"), { tone: "error" });
  }
});
els.documentsImportZip?.addEventListener("click", () => els.documentsZipInput?.click());
els.documentsZipInput?.addEventListener("change", async () => {
  const file = els.documentsZipInput.files?.[0];
  if (!file) return;
  try {
    const docs = await importObsidianZip(file);
    for (const parsed of docs) {
      await putDocument({
        id: parsed.id || createId(),
        title: parsed.title,
        body: parsed.body,
        filename: parsed.filename,
        timerId: parsed.timerId || null,
        annotations: [],
        links: [],
        createdAt: nowIso(),
        updatedAt: nowIso(),
        deletedAt: null,
      });
    }
    await refreshCaches();
    renderDocumentsList();
    scheduleSync();
    showToast(t("docs.importedCount", { count: docs.length }), { tone: "success" });
  } catch (err) {
    showToast(err instanceof Error ? err.message : t("docs.importZipFail"), { tone: "error" });
  } finally {
    els.documentsZipInput.value = "";
  }
});
document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const link = target.closest("a.wiki-link, .wiki-embed");
  if (!link) return;
  const kind = link.getAttribute("data-wiki-kind");
  const id = link.getAttribute("data-wiki-id");
  if (!kind || !id) return;
  event.preventDefault();
  void openWikiTarget(kind, id);
});

let wikiPopoverEl = null;
let wikiPopoverTimer = null;
function ensureWikiPopover() {
  if (wikiPopoverEl) return wikiPopoverEl;
  wikiPopoverEl = document.createElement("div");
  wikiPopoverEl.className = "wiki-popover neu-outset-safe";
  wikiPopoverEl.hidden = true;
  wikiPopoverEl.setAttribute("role", "tooltip");
  document.body.appendChild(wikiPopoverEl);
  return wikiPopoverEl;
}
function hideWikiPopover() {
  if (wikiPopoverTimer) clearTimeout(wikiPopoverTimer);
  wikiPopoverTimer = null;
  if (wikiPopoverEl) wikiPopoverEl.hidden = true;
}
function showWikiPopoverFor(link) {
  const kind = link.getAttribute("data-wiki-kind");
  const id = link.getAttribute("data-wiki-id");
  if (!kind || !id) return;
  const record =
    kind === "note"
      ? notesCache.find((n) => n.id === id && !n.deletedAt)
      : documentsCache.find((d) => d.id === id && !d.deletedAt);
  if (!record) return;
  const pop = ensureWikiPopover();
  const block = link.getAttribute("data-wiki-block");
  const section = link.getAttribute("data-wiki-section");
  let snippet = String(record.body || "").slice(0, 280);
  const escapeRegExp = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (block && record.body) {
    const idx = record.body.indexOf(`^${block}`);
    if (idx >= 0) snippet = record.body.slice(Math.max(0, idx - 80), idx + 160);
  } else if (section && record.body) {
    const heading = new RegExp(`^#{1,6}\\s+${escapeRegExp(section)}\\s*$`, "mi");
    const m = heading.exec(record.body);
    if (m) snippet = record.body.slice(m.index, m.index + 220);
  }
  pop.innerHTML = `<strong>${escapeHtml(record.title || "")}</strong><div class="wiki-popover-body markdown-body">${renderNoteMarkdown(snippet, { limit: 400 })}</div>`;
  pop.hidden = false;
  const rect = link.getBoundingClientRect();
  const top = Math.min(window.innerHeight - 12, rect.bottom + 8);
  let left = rect.left;
  pop.style.top = `${top + window.scrollY}px`;
  pop.style.left = `${left + window.scrollX}px`;
  requestAnimationFrame(() => {
    const pr = pop.getBoundingClientRect();
    if (pr.right > window.innerWidth - 8) {
      pop.style.left = `${Math.max(8, window.innerWidth - pr.width - 8) + window.scrollX}px`;
    }
  });
}
document.addEventListener("pointerover", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const link = target.closest("a.wiki-link");
  if (!link) return;
  if (wikiPopoverTimer) clearTimeout(wikiPopoverTimer);
  wikiPopoverTimer = setTimeout(() => showWikiPopoverFor(link), 180);
});
document.addEventListener("pointerout", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const link = target.closest("a.wiki-link");
  if (!link) return;
  const related = event.relatedTarget;
  if (related instanceof Node && (link.contains(related) || wikiPopoverEl?.contains(related))) return;
  hideWikiPopover();
});
els.timerNew?.addEventListener("click", () => startTimerEditor(null));
els.timerCancel?.addEventListener("click", hideTimerEditor);
els.timerEditor?.addEventListener("submit", (event) => saveTimer(event));
els.timerArchive?.addEventListener("click", () => archiveCurrentTimer());
els.timerColorSwatches?.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const color = target.getAttribute("data-color");
  if (!color) return;
  timerDraft.color = color;
  syncTimerSwatchSelection();
});
els.timersList?.addEventListener("click", (event) => onTimersListClick(event));
els.timersList?.addEventListener("dragstart", (event) => onTimersListDragStart(event));
els.timersList?.addEventListener("dragend", (event) => onTimersListDragEnd(event));
els.timersList?.addEventListener("dragover", (event) => onTimersListDragOver(event));
els.timersList?.addEventListener("drop", (event) => onTimersListDrop(event));

els.agendaOpen?.addEventListener("click", () => openAgenda());
els.editalOpen?.addEventListener("click", () => editalPanelApi?.open());
els.tabbarEdital?.addEventListener("click", () => editalPanelApi?.open());
els.agendaClose?.addEventListener("click", () => closeAgenda());
els.agendaPrev?.addEventListener("click", async () => {
  agendaAnchor = shiftAnchor(agendaView, agendaAnchor, -1);
  await renderAgenda();
});
els.agendaNext?.addEventListener("click", async () => {
  agendaAnchor = shiftAnchor(agendaView, agendaAnchor, 1);
  await renderAgenda();
});
els.agendaToday?.addEventListener("click", async () => {
  agendaAnchor = new Date();
  await renderAgenda();
});
els.agendaViewDay?.addEventListener("click", async () => {
  setAgendaView("day");
  await renderAgenda();
});
els.agendaViewWeek?.addEventListener("click", async () => {
  setAgendaView("week");
  await renderAgenda();
});
els.agendaViewMonth?.addEventListener("click", async () => {
  setAgendaView("month");
  await renderAgenda();
});
els.agendaDetailClose?.addEventListener("click", () => closeAgendaDetail());
els.agendaRangeToggle?.addEventListener("click", async () => {
  agendaFullDay = !agendaFullDay;
  els.agendaRangeToggle.setAttribute("aria-pressed", agendaFullDay ? "true" : "false");
  if (els.agendaRangeLabel) {
    els.agendaRangeLabel.textContent = agendaFullDay ? t("agenda.hoursFull") : t("agenda.hoursWork");
  } else {
    els.agendaRangeToggle.textContent = agendaFullDay ? t("agenda.hoursFull") : t("agenda.hoursWork");
  }
  await renderAgenda();
});
els.documentModeRead?.addEventListener("click", () => void setDocumentViewMode("read"));
els.documentModeEdit?.addEventListener("click", () => void setDocumentViewMode("edit"));
els.documentHelp?.addEventListener("click", (event) => {
  event.stopPropagation();
  if (!els.documentHelpPopover) return;
  const open = els.documentHelpPopover.hidden;
  els.documentHelpPopover.hidden = !open;
  els.documentHelp.setAttribute("aria-expanded", String(open));
});
document.addEventListener("click", (event) => {
  if (!els.documentHelpPopover || els.documentHelpPopover.hidden) return;
  const t = event.target;
  if (t instanceof Element && t.closest("#document-help-popover, #document-help, #document-help-menu")) return;
  els.documentHelpPopover.hidden = true;
  els.documentHelp?.setAttribute("aria-expanded", "false");
});
els.noteTitle?.addEventListener("input", () => scheduleNoteAutosave());
els.notePinned?.addEventListener("change", () => scheduleNoteAutosave());
els.noteRawMarkdown?.addEventListener("input", () => scheduleNoteAutosave());
els.stageRunNoteEmpty?.addEventListener("click", () => {
  stageNoteEditing = true;
  if (els.stageRunNoteEditor) {
    els.stageRunNoteEditor.hidden = false;
    els.stageRunNoteEditor.focus();
  }
  if (els.stageRunNoteEmpty) els.stageRunNoteEmpty.hidden = true;
});
els.stageRunNoteEditor?.addEventListener("input", () => scheduleStageNoteAutosave());
els.stageRunNoteEditor?.addEventListener("blur", () => { void flushStageNoteAutosave({ force: true }); });
els.stageRunNoteEditor?.addEventListener("focus", () => {
  stageNoteEditing = true;
  if (els.stageRunNoteEmpty) els.stageRunNoteEmpty.hidden = true;
});
els.agendaBoard?.addEventListener("pointerdown", onAgendaBoardPointerDown);
els.agendaBoard?.addEventListener("pointermove", onAgendaBoardPointerMove);
els.agendaBoard?.addEventListener("pointerup", onAgendaBoardPointerUp);
els.agendaBoard?.addEventListener("pointercancel", () => {
  agendaCreateDrag = null;
  clearAgendaCreatePreview();
});
els.agendaBoard?.addEventListener("click", (event) => {
  if (consumeContextClick(event)) return;
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (target.closest(".ctx-menu-trigger")) return;
  const id = target.closest("[data-block-id]")?.getAttribute("data-block-id");
  if (id) openAgendaDetail(id);
});
els.scheduleClose?.addEventListener("click", () => closeScheduleModal());
els.scheduleCancel?.addEventListener("click", () => closeScheduleModal());
els.scheduleForm?.addEventListener("submit", (event) => saveScheduleForm(event));
els.scheduleDelete?.addEventListener("click", () => deleteScheduleFromForm());
els.scheduleDate?.addEventListener("input", () => {
  els.scheduleDate.value = maskDatePtBrInput(els.scheduleDate.value);
});
els.scheduleTime?.addEventListener("input", () => {
  els.scheduleTime.value = maskTimePtBrInput(els.scheduleTime.value);
});
els.scheduleLinkAdd?.addEventListener("click", () => {
  const title = String(els.scheduleLinkTitle?.value || "").trim();
  const url = String(els.scheduleLinkUrl?.value || "").trim();
  if (!title || !isSafeHttpUrl(url)) {
    if (els.scheduleLinkError) {
      els.scheduleLinkError.hidden = false;
      els.scheduleLinkError.textContent = t("schedule.linkError");
    }
    return;
  }
  scheduleDraft.links = normalizeLinks([...scheduleDraft.links, { title, url }]);
  if (els.scheduleLinkTitle) els.scheduleLinkTitle.value = "";
  if (els.scheduleLinkUrl) els.scheduleLinkUrl.value = "";
  if (els.scheduleLinkError) els.scheduleLinkError.hidden = true;
  renderScheduleLinks();
});
els.scheduleLinksList?.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const index = target.getAttribute("data-schedule-link-remove");
  if (index == null) return;
  scheduleDraft.links.splice(Number(index), 1);
  renderScheduleLinks();
});
els.agendaDetailBody?.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const noteId = target.getAttribute("data-agenda-open-note");
  if (!noteId) return;
  closeAgenda();
  await openNotes();
  setSideTab("notes");
  const note = notesCache.find((n) => n.id === noteId);
  if (note) startNoteEditor(note);
});
els.gcalToggle?.addEventListener("change", async () => {
  setGcalLayerEnabled(Boolean(els.gcalToggle.checked));
  updateGcalChrome();
  if (!els.agendaPanel.hidden) await renderAgenda();
});
els.gcalConnect?.addEventListener("click", () => handleGcalConnect());
els.gcalReconnect?.addEventListener("click", () => handleGcalReconnect());
els.gcalDisconnect?.addEventListener("click", () => handleGcalDisconnect());
els.gcalCalendars?.addEventListener("change", async () => {
  const ids = [...els.gcalCalendars.querySelectorAll("input:checked")].map((input) => input.value);
  saveSelectedCalendarIds(ids);
  if (!els.agendaPanel.hidden) await renderAgenda();
});

document.addEventListener("keydown", onKeydown);
bindReaderScrollports();
document.addEventListener(
  "scroll",
  (event) => {
    if (event.target instanceof HTMLElement && event.target.matches(READER_SCROLL_SELECTOR)) {
      syncReaderFade(event.target);
    }
  },
  true
);
window.addEventListener("resize", () => syncAllReaderFades());

let stageAutosaveTimer = null;

function scheduleStageNoteAutosave() {
  if (stageAutosaveTimer) clearTimeout(stageAutosaveTimer);
  setSaveStatus(navigator.onLine ? "saving" : "offline");
  stageAutosaveTimer = setTimeout(() => {
    void flushStageNoteAutosave({ force: true });
  }, AUTOSAVE_MS);
}

async function flushStageNoteAutosave({ force = false } = {}) {
  if (stageAutosaveTimer) {
    clearTimeout(stageAutosaveTimer);
    stageAutosaveTimer = null;
  }
  const body = (els.stageRunNoteEditor?.value || "").trim();
  if (!body && !force) return null;
  if (!body) return null;
  const existing = resolveSessionNote();
  const now = nowIso();
  const record = {
    id: existing?.id || stageNoteDraftId || createId(),
    sessionId: lastLoggedSessionId || null,
    timerId: activeTimerId || null,
    title: existing?.title || els.stageRunSubject?.textContent || t("stage.note"),
    body: els.stageRunNoteEditor?.value || "",
    links: existing?.links || [],
    pinned: true,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: null,
  };
  stageNoteDraftId = record.id;
  setSaveStatus("saving");
  upsertOptimisticNote(record);
  try {
    await putNoteWithConflictGuard(record);
    scheduleSync();
    setSaveStatus(navigator.onLine ? "saved" : "offline");
    return record;
  } catch (err) {
    console.error(err);
    setSaveStatus("offline");
    return null;
  }
}

async function flushAllEditors() {
  await flushNoteAutosave({ force: true });
  await flushDocumentAutosave({ force: true });
  await flushStageNoteAutosave({ force: true });
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    void flushAllEditors();
    setAmbientTick(false);
  }
  if (document.visibilityState === "visible" && running) {
    remainingMs = getRemainingMs();
    if (remainingMs <= 0) completePhase();
    else render();
  }
  if (document.visibilityState === "visible" && isAlarmActive()) {
    els.alarmBanner.hidden = false;
  }
  if (document.visibilityState === "visible" && running && settings.ambientTick) {
    setAmbientTick(true, settings.soundVolume);
  }
  if (document.visibilityState === "visible" && currentUser) scheduleSync();
  if (document.visibilityState === "visible") void checkForAppUpdate();
});
window.addEventListener("pagehide", () => {
  void flushAllEditors();
});
window.addEventListener("beforeunload", () => {
  void flushAllEditors();
});
window.addEventListener("blur", () => {
  void flushAllEditors();
});
window.addEventListener("online", () => {
  if (saveStatus === "offline") setSaveStatus("saved");
});
window.addEventListener("offline", () => setSaveStatus("offline"));

ensureLegacyStatsCaptured();
loadStageNoteColumn();
try {
  if (localStorage.getItem(STORAGE_WRITING_FOCUS) === "1") setWritingFocus(true);
} catch {
  /* ignore */
}
bindStageSplitter();
syncWritingFocusButton();

applyTheme();
applyLocale(getLocale());
els.ring.style.strokeDasharray = `${CIRCUMFERENCE}`;
resetPhaseTiming();
renderAppVersion();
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
// Notes are a dedicated full-page view — never auto-open over Foco.
persistNotesOpen(false);
applyNotesOpen(false);
/* Idle Foco owns the subject list; the old rail stays available from Matérias. */
setIdlePane("start");
renderFocoIdle();

setSideTab("notes");
setAgendaView("week");
ensureTimerEditorChrome();
renderSessionPlan();
renderStudyStage();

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
refreshCaches()
  .then(async () => {
    const active = getActiveTimer();
    if (active) {
      const mins = timerToSettingsMinutes(active);
      settings = { ...settings, ...mins };
      saveSettings();
      resetPhaseTiming();
      render(true);
      updateActiveTimerChip();
      renderTimersList();
    }
  })
  .catch(() => {});

onAuthChange(async (event, session) => {
  if (event === "PASSWORD_RECOVERY") {
    showApp({ mark: true });
    openAuthModal({ view: "recovery" });
  }
  await handleAuthUser(session?.user ?? null, { offerUpload: Boolean(session?.user) });
});

try {
  if (localStorage.getItem(STORAGE_LISTS_DRAWER) === "1") document.body.classList.add("lists-drawer-open");
  if (localStorage.getItem(STORAGE_META_DRAWER) === "1") document.body.classList.add("meta-drawer-open");
} catch {}
syncEditorChrome();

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

async function fillTopicSelect(select, selected) {
  if (!select) return;
  const topics = await getAllStudyTopics();
  const options = [`<option value="">${t("edital.noTopic")}</option>`].concat(
    topics.map((topic) => `<option value="${topic.id}">${escapeHtml(topic.title)}</option>`)
  );
  select.innerHTML = options.join("");
  select.value = selected && topics.some((topic) => topic.id === selected) ? selected : "";
}

const editalPanelApi = createEditalPanel({
  getSessions: () => sessionsCache,
  getNotes: () => notesCache,
  getDocuments: () => documentsCache,
  getTimers: () => timersCache,
  formatWhen: (iso) => formatIdleWhen(iso),
  scheduleSync,
  prompt: async (title) => {
    const value = await uiPrompt({ title, message: title, defaultValue: "" });
    return value == null ? "" : String(value).trim();
  },
  confirm: async (message) => uiConfirm({ title: t("common.delete"), message }),
  beforeOpen: async () => {
    closeAgenda();
    closeSubjectsRail();
    if (!els.notesPanel.hidden) await closeNotes();
    await refreshCaches();
  },
  afterOpen: () => {
    els.editalOpen?.setAttribute("aria-expanded", "true");
    syncChromeNav("edital");
  },
  afterClose: () => {
    els.editalOpen?.setAttribute("aria-expanded", "false");
    syncChromeNav(getActivePrimaryView());
  },
  getScheduled: () => scheduledCache,
  timerIdForSubject: (subjectId) => {
    const subject = studyTopicsCache.find((row) => row.id === subjectId);
    const timer = liveTimers().find(
      (row) => normalizeTimerNameKey(row.name || row.subject) === normalizeTimerNameKey(subject?.title || "")
    );
    return timer?.id || null;
  },
  onCycleSaved: async () => {
    await refreshCaches();
    renderFocoIdle();
  },
  scheduleCycle: async (blocks) => {
    for (const block of blocks || []) {
      await putScheduled({
        id: createId(),
        ...block,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        deletedAt: null,
      });
    }
    await refreshCaches();
    scheduleSync();
    if (els.agendaPanel && !els.agendaPanel.hidden) renderAgenda().catch(() => {});
  },
  studyTopic: async (topicId) => {
    saveActiveTopicId(topicId);
    const topics = await getAllStudyTopics();
    const topic = topics.find((row) => row.id === topicId);
    const subject = topic
      ? topics.find((row) => row.id === topic.parentId) || topic
      : null;
    const timer = liveTimers().find(
      (row) =>
        normalizeTimerNameKey(row.name || row.subject) ===
        normalizeTimerNameKey(subject?.title || "")
    );
    if (timer) await selectIdleSubject(timer.id);
    syncChromeNav("foco");
    renderFocoIdle();
  },
});
void editalPanelApi.refresh();

// Expose a tiny test hook for unit-style checks in Playwright.
window.__pomodoroTest = {
  flushAllEditors,
  flushNoteAutosave,
  flushDocumentAutosave,
  flushStageNoteAutosave,
  AUTOSAVE_MS,
  setEditorFocus,
  syncEditorChrome,
  toggleEditorFocus,
  setListsDrawer,
  setMetaDrawer,
  pickNewer: (a, b) => (String(b.updatedAt) >= String(a.updatedAt) ? b : a),
  renderMarkdown,
  renderNoteMarkdown,
  filterNotes,
  groupNotesByTimer,
  normalizeLinks,
  parseImportText,
  sessionToRemote,
  noteToRemote,
  timerToRemote,
  timersToCsv,
  timerToSettingsMinutes,
  probeRlsWhenSignedOut,
  friendlyAuthError,
  friendlyGcalError,
  openAuthModal,
  resolveInitialView,
  markVisited,
  getMarkdown,
  showApp,
  showLanding,
  fetchExternalProviders,
  consumeAuthRedirectError,
  ensureKatexReady,
  openPrintHtml,
  notesToPrintHtml,
  getSettings: () => settings,
  setLatex: async (on) => {
    settings = { ...settings, latex: Boolean(on) };
    saveSettings();
    await refreshMarkdownViews();
  },
  getDocumentsCache: () => documentsCache,
  putDocument,
  startDocumentEditor,
  renderDocumentsList,
  t,
  getLocale,
  applyLocale,
  assertLocaleParity,
  render,
  getActiveTimerId: () => activeTimerId,
  getTimersCache: () => timersCache,
  selectActiveTimer,
  getSessionPlan: () => getEffectivePlan(),
  applySessionPlan,
  SESSION_PRESETS,
  normalizeSessionPlan,
  openAgenda,
  closeAgenda,
  openNotes,
  openDocuments,
  closeNotes,
  hideNoteEditor,
  hideDocumentEditor,
  openScheduleModal,
  closeScheduleModal,
  renderAgenda,
  renderStudyStage,
  renderFocoIdle,
  completePhase,
  finishReviewGrade,
  openShortcutsSheet,
  closeShortcutsSheet,
  setSideTab,
  putScheduled,
  getAllScheduled,
  putSession,
  putNote,
  putTimer,
  createDefaultTimerRecord,
  refreshCaches,
  normalizeTimerNameKey,
  partitionDuplicateTimers,
  dedupeTimersByName,
  parseScheduleDateTime,
  formatDatePtBr,
  formatTimePtBr,
  createId,
  nowIso,
  uiConfirm,
  uiPrompt,
  uiAlert,
  getAllNotes,
  getNote,
  deleteNote,
  startNoteEditor,
  renderNotesList,
  getNotesCache: () => notesCache,
  getScheduledCache: () => scheduledCache,
  isContextMenuOpen,
  closeContextMenu,
  deleteNoteWithUndo,
  deleteDocumentWithUndo,
  openDadosPanel,
  closeDadosPanel,
  checkForAppUpdate,
  getAppBuild: () => APP_BUILD,
};
