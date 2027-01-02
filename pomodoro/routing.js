/** Landing ↔ app routing + first-visit cookie/localStorage flag. */

export const VISIT_COOKIE = "pomodoro_visited";
export const VISIT_STORAGE = "pomodoro.visited.v1";
export const APP_HASH = "#app";
export const LANDING_HASH = "#landing";
export const PRIVACY_HASH = "#privacidade";

export function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function writeCookie(name, value, days = 400) {
  const maxAge = days * 24 * 60 * 60;
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/pomodoro; SameSite=Lax`;
}

export function hasVisitedFlag() {
  try {
    if (localStorage.getItem(VISIT_STORAGE) === "1") return true;
  } catch {
    /* private mode */
  }
  return readCookie(VISIT_COOKIE) === "1";
}

export function markVisited() {
  try {
    localStorage.setItem(VISIT_STORAGE, "1");
  } catch {
    /* ignore */
  }
  writeCookie(VISIT_COOKIE, "1");
}

export function clearVisitedFlag() {
  try {
    localStorage.removeItem(VISIT_STORAGE);
  } catch {
    /* ignore */
  }
  document.cookie = `${VISIT_COOKIE}=; Max-Age=0; Path=/pomodoro; SameSite=Lax`;
}

export function appUrl() {
  const base = `${location.origin}${location.pathname.replace(/\/?$/, "/")}`.replace(/index\.html$/, "");
  return `${base}${APP_HASH}`;
}

export function landingUrl() {
  const base = `${location.origin}${location.pathname.replace(/\/?$/, "/")}`.replace(/index\.html$/, "");
  return `${base}${LANDING_HASH}`;
}

function hashType() {
  const raw = (location.hash || "").replace(/^#/, "").toLowerCase();
  if (!raw) return "";
  // auth recovery often uses #access_token=...&type=recovery
  if (raw.includes("type=recovery") || raw.startsWith("access_token")) return "auth";
  if (raw.startsWith("error")) return "auth";
  if (raw === "app" || raw.startsWith("app?")) return "app";
  if (raw === "landing" || raw.startsWith("landing")) return "landing";
  if (raw === "privacidade" || raw.startsWith("privacy")) return "privacy";
  return raw;
}

export function queryWantsApp() {
  const params = new URLSearchParams(location.search);
  return params.get("app") === "1" || params.get("start") === "app";
}

export function queryWantsLanding() {
  const params = new URLSearchParams(location.search);
  return params.get("landing") === "1" || params.get("view") === "landing";
}

/**
 * Decide initial surface.
 * Auth callbacks and explicit app deep links always open the app.
 */
export function resolveInitialView({ signedIn = false } = {}) {
  const hash = hashType();
  if (hash === "auth") return "app";
  if (hash === "privacy") return "privacy";
  if (hash === "landing" || queryWantsLanding()) return "landing";
  if (hash === "app" || queryWantsApp()) return "app";
  if (signedIn) return "app";
  if (hasVisitedFlag()) return "app";
  return "landing";
}

export function setAppHash() {
  if (location.hash !== APP_HASH) {
    history.replaceState(null, "", `${location.pathname}${location.search}${APP_HASH}`);
  }
}

export function setLandingHash() {
  if (location.hash !== LANDING_HASH) {
    history.replaceState(null, "", `${location.pathname}${location.search}${LANDING_HASH}`);
  }
}
