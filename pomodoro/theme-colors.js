/** Theme accent helpers: palettes, AA contrast, Soft UI surface derivation. */

export const THEME_PRESETS = [
  { id: "indigo", label: "Índigo", primary: "#4c6ef5", secondary: "#845ef7" },
  { id: "teal", label: "Teal", primary: "#12b886", secondary: "#15aabf" },
  { id: "coral", label: "Coral", primary: "#f76707", secondary: "#e8590c" },
  { id: "slate", label: "Ardósia", primary: "#495057", secondary: "#868e96" },
  { id: "forest", label: "Floresta", primary: "#2f9e44", secondary: "#37b24d" },
  { id: "plum", label: "Ameixa", primary: "#9c36b5", secondary: "#ae3ec9" },
];

export const STORAGE_THEME_COLORS = "pomodoro.themeColors.v1";

/**
 * @param {string} hex
 */
export function parseHex(hex) {
  const raw = String(hex || "")
    .trim()
    .replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return null;
  return {
    r: parseInt(raw.slice(0, 2), 16),
    g: parseInt(raw.slice(2, 4), 16),
    b: parseInt(raw.slice(4, 6), 16),
    hex: `#${raw.toLowerCase()}`,
  };
}

function channel(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** Relative luminance (WCAG). */
export function relativeLuminance(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return 0;
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function contrastRatio(a, b) {
  const L1 = relativeLuminance(a);
  const L2 = relativeLuminance(b);
  const light = Math.max(L1, L2);
  const dark = Math.min(L1, L2);
  return (light + 0.05) / (dark + 0.05);
}

/** Pick black/white text that meets AA on the given background when possible. */
export function pickTextOn(bgHex, { prefer = "#ffffff" } = {}) {
  const white = contrastRatio(bgHex, "#ffffff");
  const black = contrastRatio(bgHex, "#111111");
  if (prefer === "#ffffff" && white >= 4.5) return "#ffffff";
  if (prefer !== "#ffffff" && black >= 4.5) return "#111111";
  return white >= black ? "#ffffff" : "#111111";
}

export function meetsAa(fg, bg, min = 4.5) {
  return contrastRatio(fg, bg) >= min;
}

/** Darken/lighten a color until white or black text hits AA. */
export function ensureAaBackground(hex, min = 4.5) {
  let current = parseHex(hex)?.hex || "#4c6ef5";
  for (let i = 0; i < 24; i += 1) {
    const fg = pickTextOn(current);
    if (meetsAa(fg, current, min)) return { bg: current, fg };
    // Nudge toward darker if white text preferred, else lighter
    current = fg === "#ffffff" ? shade(current, -0.06) : shade(current, 0.06);
  }
  const fg = pickTextOn(current);
  return { bg: current, fg };
}

function shade(hex, amount) {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  const mix = (c) => {
    if (amount < 0) return Math.max(0, Math.round(c * (1 + amount)));
    return Math.min(255, Math.round(c + (255 - c) * amount));
  };
  return `#${[mix(rgb.r), mix(rgb.g), mix(rgb.b)].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * @param {{ primary?: string, secondary?: string, preset?: string | null }} [raw]
 */
export function normalizeThemeColors(raw = {}) {
  const preset = THEME_PRESETS.find((p) => p.id === raw.preset) || null;
  const primary = parseHex(raw.primary)?.hex || preset?.primary || THEME_PRESETS[0].primary;
  const secondary = parseHex(raw.secondary)?.hex || preset?.secondary || THEME_PRESETS[0].secondary;
  return {
    preset: preset?.id || raw.preset || null,
    primary,
    secondary,
  };
}

export function loadThemeColors(storage = localStorage) {
  try {
    const raw = storage?.getItem?.(STORAGE_THEME_COLORS);
    if (!raw) return normalizeThemeColors({ preset: "indigo" });
    return normalizeThemeColors(JSON.parse(raw));
  } catch {
    return normalizeThemeColors({ preset: "indigo" });
  }
}

export function saveThemeColors(colors, storage = localStorage) {
  try {
    storage?.setItem?.(STORAGE_THEME_COLORS, JSON.stringify(normalizeThemeColors(colors)));
  } catch {
    /* ignore */
  }
}

/**
 * Apply accent CSS variables on :root for the active theme surface.
 * @param {{ primary: string, secondary: string }} colors
 * @param {'light' | 'dark'} theme
 * @param {HTMLElement} [root]
 */
export function applyAccentVars(colors, theme, root = document.documentElement) {
  const primary = colors.primary;
  const secondary = colors.secondary;
  const aa = ensureAaBackground(primary);
  const strong = aa.bg;
  const btnText = aa.fg;
  root.style.setProperty("--user-accent", primary);
  root.style.setProperty("--user-accent-secondary", secondary);
  root.style.setProperty("--accent", theme === "dark" ? lighten(primary, 0.22) : primary);
  root.style.setProperty("--accent-strong", strong);
  root.style.setProperty("--accent-soft", hexToRgba(primary, theme === "dark" ? 0.2 : 0.16));
  root.style.setProperty("--accent-btn", strong);
  root.style.setProperty("--accent-btn-end", secondary);
  root.style.setProperty("--accent-text", btnText);
  root.style.setProperty("--ring-progress", theme === "dark" ? lighten(primary, 0.18) : strong);
  root.style.setProperty("--focus-ring", hexToRgba(primary, 0.45));
  root.dataset.accentAa = meetsAa(btnText, strong) ? "pass" : "fail";
}

// keep lighten helper name used below

function hexToRgba(hex, alpha) {
  const rgb = parseHex(hex);
  if (!rgb) return `rgba(76, 110, 245, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

function lighten(hex, amount) {
  return shade(hex, Math.abs(amount));
}
