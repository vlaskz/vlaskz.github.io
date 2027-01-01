(() => {
  "use strict";

  const STORAGE_SETTINGS = "pomodoro.settings.v1";
  const STORAGE_STATS = "pomodoro.stats.v1";
  const STORAGE_THEME = "pomodoro.theme.v1";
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
    focus: { label: "Foco", titlePrefix: "Foco" },
    shortBreak: { label: "Pausa curta", titlePrefix: "Pausa" },
    longBreak: { label: "Pausa longa", titlePrefix: "Pausa longa" },
  };

  const els = {
    phaseLabel: document.getElementById("phase-label"),
    timeDisplay: document.getElementById("time-display"),
    timeAnnounce: document.getElementById("time-announce"),
    ring: document.getElementById("ring-progress"),
    timerWrap: document.querySelector(".timer-wrap"),
    btnToggle: document.getElementById("btn-toggle"),
    btnReset: document.getElementById("btn-reset"),
    btnSkip: document.getElementById("btn-skip"),
    sessionMeta: document.getElementById("session-meta"),
    statSessions: document.getElementById("stat-sessions"),
    statMinutes: document.getElementById("stat-minutes"),
    themeToggle: document.getElementById("theme-toggle"),
    settingsOpen: document.getElementById("settings-open"),
    settingsClose: document.getElementById("settings-close"),
    settingsOverlay: document.getElementById("settings-overlay"),
    settingsPanel: document.getElementById("settings-panel"),
    settingsForm: document.getElementById("settings-form"),
    settingFocus: document.getElementById("setting-focus"),
    settingShort: document.getElementById("setting-short"),
    settingLong: document.getElementById("setting-long"),
    settingCycle: document.getElementById("setting-cycle"),
    settingAutostart: document.getElementById("setting-autostart"),
    settingSound: document.getElementById("setting-sound"),
    settingNotify: document.getElementById("setting-notify"),
  };

  /** @type {typeof DEFAULT_SETTINGS} */
  let settings = loadSettings();
  let stats = loadStats();
  let theme = loadTheme();

  let phase = "focus";
  let completedFocusInCycle = 0;
  let remainingMs = settings.focus * 60 * 1000;
  let durationMs = remainingMs;
  let running = false;
  let endTimestamp = null;
  let rafId = null;
  let lastAnnouncedMinute = null;
  let audioCtx = null;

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

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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

  function updateRing() {
    const progress = durationMs <= 0 ? 0 : remainingMs / durationMs;
    const offset = CIRCUMFERENCE * (1 - progress);
    els.ring.style.strokeDasharray = `${CIRCUMFERENCE}`;
    els.ring.style.strokeDashoffset = `${offset}`;
  }

  function updateStatsView() {
    if (stats.date !== todayKey()) {
      stats = { date: todayKey(), sessions: 0, focusMinutes: 0 };
      saveStats();
    }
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
    running = true;
    endTimestamp = Date.now() + remainingMs;
    els.btnToggle.textContent = "Pausar";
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

  function resetPhase() {
    pause();
    durationMs = phaseDurationMs();
    remainingMs = durationMs;
    lastAnnouncedMinute = null;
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

  function recordFocusCompletion() {
    if (stats.date !== todayKey()) {
      stats = { date: todayKey(), sessions: 0, focusMinutes: 0 };
    }
    stats.sessions += 1;
    stats.focusMinutes += settings.focus;
    saveStats();
  }

  function advanceFromFocus({ countCompletion }) {
    if (countCompletion) {
      recordFocusCompletion();
    }
    completedFocusInCycle += 1;
    if (completedFocusInCycle >= settings.sessionsUntilLong) {
      completedFocusInCycle = 0;
      return "longBreak";
    }
    return "shortBreak";
  }

  function nextPhase({ countCompletion }) {
    if (phase === "focus") {
      return advanceFromFocus({ countCompletion });
    }
    return "focus";
  }

  function enterPhase(next, { auto = false } = {}) {
    phase = next;
    durationMs = phaseDurationMs(next);
    remainingMs = durationMs;
    endTimestamp = null;
    running = false;
    lastAnnouncedMinute = null;
    cancelAnimationFrame(rafId);
    rafId = null;
    render(true);
    if (auto && settings.autoStart) {
      start();
    }
  }

  function completePhase() {
    pause();
    remainingMs = 0;
    render(true);
    playChime();

    const finished = PHASES[phase].label;
    const upcoming = nextPhase({ countCompletion: true });
    notify(`${finished} concluído`, `Próximo: ${PHASES[upcoming].label}`);
    enterPhase(upcoming, { auto: true });
  }

  function skip() {
    pause();
    const upcoming = nextPhase({ countCompletion: false });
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

  function openSettings() {
    fillSettingsForm();
    els.settingsPanel.hidden = false;
    els.settingsOverlay.hidden = false;
    els.settingsOpen.setAttribute("aria-expanded", "true");
    els.settingsClose.focus();
  }

  function closeSettings() {
    els.settingsPanel.hidden = true;
    els.settingsOverlay.hidden = true;
    els.settingsOpen.setAttribute("aria-expanded", "false");
    els.settingsOpen.focus();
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
    resetPhase();
  }

  function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
  }

  function onKeydown(event) {
    if (isTypingTarget(event.target)) return;
    if (!els.settingsPanel.hidden && event.key === "Escape") {
      event.preventDefault();
      closeSettings();
      return;
    }
    if (!els.settingsPanel.hidden) return;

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

  // Fix settings gear icon in HTML via JS would be overkill; leave as-is if ok.
  els.btnToggle.addEventListener("click", () => {
    ensureAudio();
    toggle();
  });
  els.btnReset.addEventListener("click", resetPhase);
  els.btnSkip.addEventListener("click", skip);
  els.themeToggle.addEventListener("click", () => {
    theme = theme === "dark" ? "light" : "dark";
    localStorage.setItem(STORAGE_THEME, theme);
    applyTheme();
  });
  els.settingsOpen.addEventListener("click", openSettings);
  els.settingsClose.addEventListener("click", closeSettings);
  els.settingsOverlay.addEventListener("click", closeSettings);
  els.settingsForm.addEventListener("submit", onSettingsSubmit);
  document.addEventListener("keydown", onKeydown);
  document.addEventListener("visibilitychange", onVisibilityChange);

  applyTheme();
  els.ring.style.strokeDasharray = `${CIRCUMFERENCE}`;
  resetPhase();
  registerServiceWorker();
})();
