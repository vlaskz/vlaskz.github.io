/**
 * End-of-phase alerts: Web Audio chimes, vibration, looping until ack.
 * Audio unlocks on first user gesture (autoplay policy).
 */

import { t } from "./i18n.js";

/** @typedef {'chime'|'bell'|'soft'|'glass'|'wood'} SoundId */
/** @typedef {'soft'|'pulse'|'long'|'off'} VibrateId */

export const SOUND_OPTIONS = [
  { id: "chime", get label() { return t("sound.chime"); } },
  { id: "bell", get label() { return t("sound.bell"); } },
  { id: "soft", get label() { return t("sound.soft"); } },
  { id: "glass", get label() { return t("sound.glass"); } },
  { id: "wood", get label() { return t("sound.wood"); } },
];

export const VIBRATE_OPTIONS = [
  { id: "soft", get label() { return t("vibrate.soft"); }, pattern: [40, 60, 40] },
  { id: "pulse", get label() { return t("vibrate.pulse"); }, pattern: [80, 100, 80, 100, 80] },
  { id: "long", get label() { return t("vibrate.long"); }, pattern: [220, 120, 220] },
  { id: "off", get label() { return t("vibrate.off"); }, pattern: [] },
];

/** @type {AudioContext | null} */
let ctx = null;
let unlocked = false;
/** @type {ReturnType<typeof setTimeout> | null} */
let alarmTimer = null;
/** @type {OscillatorNode | null} */
let ambientOsc = null;
/** @type {GainNode | null} */
let ambientGain = null;
let alarmActive = false;
let alarmRepeatsLeft = 0;
/** @type {(() => void) | null} */
let onAlarmState = null;

const TONES = {
  chime: [
    { f: 523.25, d: 0.55, g: 0.14 },
    { f: 659.25, d: 0.55, g: 0.12 },
    { f: 783.99, d: 0.7, g: 0.11 },
  ],
  bell: [
    { f: 440, d: 0.9, g: 0.16, type: "triangle" },
    { f: 880, d: 0.7, g: 0.06, type: "sine" },
  ],
  soft: [
    { f: 392, d: 0.8, g: 0.1, type: "sine" },
    { f: 494, d: 0.9, g: 0.08, type: "sine" },
  ],
  glass: [
    { f: 1046.5, d: 0.45, g: 0.08, type: "sine" },
    { f: 1318.5, d: 0.55, g: 0.07, type: "sine" },
    { f: 1568, d: 0.65, g: 0.05, type: "triangle" },
  ],
  wood: [
    { f: 180, d: 0.18, g: 0.2, type: "triangle" },
    { f: 120, d: 0.22, g: 0.12, type: "sine" },
  ],
};

export function setAlarmStateListener(cb) {
  onAlarmState = cb;
}

function emitAlarmState() {
  onAlarmState?.(alarmActive);
}

export function isAlarmActive() {
  return alarmActive;
}

export function unlockAudio() {
  const audio = ensureCtx();
  if (!audio) return null;
  if (audio.state === "suspended") {
    audio.resume().catch(() => {});
  }
  unlocked = true;
  // Prime with a near-silent blip so later background playback is allowed.
  try {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    gain.gain.value = 0.00001;
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.01);
  } catch {
    /* ignore */
  }
  return audio;
}

function ensureCtx() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  return ctx;
}

/**
 * @param {SoundId} soundId
 * @param {number} volume 0..1
 * @param {number} [whenOffset]
 */
export function playTone(soundId, volume = 0.7, whenOffset = 0) {
  const audio = unlockAudio() || ensureCtx();
  if (!audio) return;
  const notes = TONES[soundId] || TONES.chime;
  const now = audio.currentTime + whenOffset;
  const vol = Math.max(0, Math.min(1, volume));
  notes.forEach((note, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = note.type || "sine";
    osc.frequency.value = note.f;
    const start = now + i * 0.07;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, note.g * vol), start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + note.d);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + note.d + 0.05);
  });
}

/**
 * @param {{ soundId: SoundId, volume: number, repeats: number, loopUntilAck: boolean, vibrate: VibrateId }} opts
 */
export function startPhaseAlarm(opts) {
  stopPhaseAlarm({ silent: true });
  alarmActive = true;
  emitAlarmState();

  const repeats = Math.max(0, Number(opts.repeats) || 0);
  alarmRepeatsLeft = opts.loopUntilAck ? Infinity : Math.max(1, repeats);

  const fire = () => {
    if (!alarmActive) return;
    playTone(opts.soundId, opts.volume);
    vibrate(opts.vibrate);
    if (alarmRepeatsLeft !== Infinity) {
      alarmRepeatsLeft -= 1;
      if (alarmRepeatsLeft <= 0) {
        // Keep banner until user acknowledges if they want a clear stop control;
        // auto-clear after final chime when not looping.
        alarmTimer = setTimeout(() => stopPhaseAlarm(), 1200);
        return;
      }
    }
    alarmTimer = setTimeout(fire, 1600);
  };
  fire();
}

export function stopPhaseAlarm({ silent = false } = {}) {
  if (alarmTimer) {
    clearTimeout(alarmTimer);
    alarmTimer = null;
  }
  const was = alarmActive;
  alarmActive = false;
  alarmRepeatsLeft = 0;
  if (was) emitAlarmState();
  if (!silent && "vibrate" in navigator) {
    try {
      navigator.vibrate(0);
    } catch {
      /* ignore */
    }
  }
}

/**
 * @param {VibrateId} id
 */
export function vibrate(id) {
  if (!id || id === "off" || !("vibrate" in navigator)) return;
  const opt = VIBRATE_OPTIONS.find((v) => v.id === id);
  if (!opt || !opt.pattern.length) return;
  try {
    navigator.vibrate(opt.pattern);
  } catch {
    /* ignore */
  }
}

export function setAmbientTick(enabled, volume = 0.15) {
  const audio = ensureCtx();
  if (!audio) return;
  if (!enabled) {
    if (ambientOsc) {
      try {
        ambientOsc.stop();
      } catch {
        /* ignore */
      }
      ambientOsc.disconnect();
      ambientOsc = null;
    }
    if (ambientGain) {
      ambientGain.disconnect();
      ambientGain = null;
    }
    return;
  }
  unlockAudio();
  if (ambientOsc) return;
  ambientGain = audio.createGain();
  ambientGain.gain.value = Math.max(0.02, volume * 0.08);
  ambientOsc = audio.createOscillator();
  ambientOsc.type = "sine";
  ambientOsc.frequency.value = 880;
  // Soft tick via LFO on gain
  const lfo = audio.createOscillator();
  const lfoGain = audio.createGain();
  lfo.frequency.value = 1; // 1 Hz tick-ish pulse
  lfoGain.gain.value = ambientGain.gain.value;
  ambientGain.gain.value = 0.0001;
  lfo.connect(lfoGain);
  lfoGain.connect(ambientGain.gain);
  ambientOsc.connect(ambientGain);
  ambientGain.connect(audio.destination);
  ambientOsc.start();
  lfo.start();
}

/**
 * @param {string} title
 * @param {string} body
 * @param {{ enabled?: boolean }} [opts]
 */
export function notifyPhase(title, body, opts = {}) {
  if (opts.enabled === false) return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible") return;
  try {
    const n = new Notification(title, {
      body,
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      tag: "pomodoro-phase",
      renotify: true,
      silent: false,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    /* ignore */
  }
}

const FAVICON_BASE = "icons/favicon-32.png";
let faviconBaseImg = null;
let faviconBaseFailed = false;

function loadFaviconBase() {
  if (faviconBaseImg || faviconBaseFailed) return faviconBaseImg;
  const img = new Image();
  img.decoding = "async";
  img.src = FAVICON_BASE;
  img.onload = () => {
    faviconBaseImg = img;
  };
  img.onerror = () => {
    faviconBaseFailed = true;
  };
  faviconBaseImg = img;
  return img;
}

/** Draw crow favicon with an optional circular progress ring. */
export function updateFaviconProgress(ratio, color = "#e85d4c", track = "rgba(255,255,255,0.15)") {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext("2d");
  if (!c) return;

  const base = loadFaviconBase();
  const pad = 6;
  if (base?.complete && base.naturalWidth > 0) {
    c.drawImage(base, pad, pad, size - pad * 2, size - pad * 2);
  } else {
    // Fallback ring center until the crow asset loads.
    c.beginPath();
    c.arc(32, 32, 10, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }

  const r = 28;
  c.beginPath();
  c.arc(32, 32, r, 0, Math.PI * 2);
  c.strokeStyle = track;
  c.lineWidth = 5;
  c.stroke();
  const start = -Math.PI / 2;
  const end = start + Math.PI * 2 * Math.max(0, Math.min(1, ratio));
  c.beginPath();
  c.arc(32, 32, r, start, end);
  c.strokeStyle = color;
  c.lineWidth = 5;
  c.lineCap = "round";
  c.stroke();

  let link = document.querySelector("link[rel='icon'][data-dynamic='1']");
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    link.dataset.dynamic = "1";
    document.head.appendChild(link);
  }
  link.type = "image/png";
  link.href = canvas.toDataURL("image/png");
}
