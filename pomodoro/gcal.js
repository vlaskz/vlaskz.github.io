/** Google Calendar readonly client (browser-only token). */

import { getSupabase, getSession } from "./auth.js";
import { appRedirectUrl } from "./config.js";

const GCAL_SCOPE = "https://www.googleapis.com/auth/calendar.readonly";
const TOKEN_KEY = "pomodoro.gcal.providerToken.v1";
const CALENDARS_KEY = "pomodoro.gcal.calendars.v1";
const ENABLED_KEY = "pomodoro.gcal.enabled.v1";
const SELECTED_KEY = "pomodoro.gcal.selected.v1";
const ACCOUNT_KEY = "pomodoro.gcal.accountEmail.v1";

/** @type {string | null} */
let memoryToken = null;
/** @type {'ok' | 'missing' | 'expired'} */
let tokenState = "missing";

export function gcalScope() {
  return GCAL_SCOPE;
}

export function isGcalLayerEnabled() {
  return localStorage.getItem(ENABLED_KEY) === "1";
}

export function setGcalLayerEnabled(on) {
  localStorage.setItem(ENABLED_KEY, on ? "1" : "0");
}

export function loadSelectedCalendarIds() {
  try {
    const raw = localStorage.getItem(SELECTED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function saveSelectedCalendarIds(ids) {
  localStorage.setItem(SELECTED_KEY, JSON.stringify([...new Set(ids.map(String))]));
}

export function loadCachedCalendars() {
  try {
    const raw = sessionStorage.getItem(CALENDARS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function cacheCalendars(list) {
  sessionStorage.setItem(CALENDARS_KEY, JSON.stringify(list || []));
}

export function getStoredGcalToken() {
  if (memoryToken) return memoryToken;
  try {
    memoryToken = sessionStorage.getItem(TOKEN_KEY);
  } catch {
    memoryToken = null;
  }
  return memoryToken;
}

export function setStoredGcalToken(token) {
  memoryToken = token || null;
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export function clearGcalToken() {
  setStoredGcalToken(null);
  tokenState = "missing";
}

export function getGcalTokenState() {
  if (getStoredGcalToken()) return tokenState === "expired" ? "expired" : "ok";
  return tokenState === "expired" ? "expired" : "missing";
}

export function setGcalTokenState(state) {
  tokenState = state === "expired" || state === "ok" ? state : "missing";
}

export function getGcalAccountEmail() {
  try {
    return sessionStorage.getItem(ACCOUNT_KEY) || "";
  } catch {
    return "";
  }
}

export function setGcalAccountEmail(email) {
  try {
    if (email) sessionStorage.setItem(ACCOUNT_KEY, String(email));
    else sessionStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* ignore */
  }
}

export function disconnectGoogleCalendar() {
  clearGcalToken();
  setGcalAccountEmail("");
  setGcalLayerEnabled(false);
  try {
    sessionStorage.removeItem(CALENDARS_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Capture provider_token from the current Supabase session when Calendar scope is present.
 */
export async function refreshGcalTokenFromSession() {
  const session = await getSession();
  const token = session?.provider_token || null;
  if (token) {
    setStoredGcalToken(token);
    setGcalTokenState("ok");
    const email = session?.user?.email || session?.user?.user_metadata?.email || "";
    if (email) setGcalAccountEmail(email);
  }
  return token;
}

/**
 * Explicit opt-in: link/reauth Google with calendar.readonly. Does not run on normal login.
 */
export async function connectGoogleCalendar() {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.linkIdentity({
    provider: "google",
    options: {
      redirectTo: appRedirectUrl(),
      scopes: GCAL_SCOPE,
      queryParams: {
        access_type: "offline",
        prompt: "consent",
      },
      skipBrowserRedirect: true,
    },
  });
  if (error) {
    // Fallback for accounts that need signInWithOAuth instead of linkIdentity
    const retry = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: appRedirectUrl(),
        scopes: GCAL_SCOPE,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
        skipBrowserRedirect: true,
      },
    });
    if (retry.error) throw retry.error;
    if (retry.data?.url) {
      window.location.assign(retry.data.url);
      return { redirected: true };
    }
    throw new Error("Não foi possível iniciar a conexão com o Google Agenda.");
  }
  if (data?.url) {
    window.location.assign(data.url);
    return { redirected: true };
  }
  const token = await refreshGcalTokenFromSession();
  if (!token) {
    const err = new Error("Escopo do Google Agenda não concedido.");
    err.code = "GCAL_SCOPE_MISSING";
    throw err;
  }
  return { redirected: false, token };
}

async function gcalFetch(path, params = {}) {
  const token = getStoredGcalToken() || (await refreshGcalTokenFromSession());
  if (!token) {
    const err = new Error("Conecte o Google Agenda para ver seus eventos.");
    err.code = "GCAL_TOKEN_MISSING";
    throw err;
  }
  const url = new URL(`https://www.googleapis.com/calendar/v3/${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v != null && v !== "") url.searchParams.set(k, String(v));
  }
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401 || res.status === 403) {
    setStoredGcalToken(null);
    setGcalTokenState("expired");
    const err = new Error("Sessão do Google Agenda expirada. Reconecte para continuar.");
    err.code = "GCAL_TOKEN_EXPIRED";
    throw err;
  }
  if (!res.ok) {
    const text = await res.text();
    const err = new Error(text.slice(0, 180) || `Google Calendar ${res.status}`);
    err.code = "GCAL_API_ERROR";
    throw err;
  }
  return res.json();
}

export async function listGoogleCalendars() {
  const json = await gcalFetch("users/me/calendarList", { maxResults: 250 });
  const items = (json.items || []).map((item) => ({
    id: item.id,
    summary: item.summary || item.id,
    primary: Boolean(item.primary),
    backgroundColor: item.backgroundColor || "#9aa0a6",
    selected: item.selected !== false,
  }));
  cacheCalendars(items);
  if (!loadSelectedCalendarIds().length) {
    const primary = items.find((c) => c.primary) || items[0];
    if (primary) saveSelectedCalendarIds([primary.id]);
  }
  return items;
}

/**
 * @param {{ timeMin: string, timeMax: string, calendarIds?: string[] }} range
 */
export async function listGoogleEvents(range) {
  const ids = range.calendarIds?.length ? range.calendarIds : loadSelectedCalendarIds();
  if (!ids.length) return [];
  const colorById = new Map(loadCachedCalendars().map((cal) => [cal.id, cal.backgroundColor || "#9aa0a6"]));
  const events = [];
  for (const calendarId of ids) {
    const json = await gcalFetch(`calendars/${encodeURIComponent(calendarId)}/events`, {
      timeMin: range.timeMin,
      timeMax: range.timeMax,
      singleEvents: true,
      orderBy: "startTime",
      maxResults: 2500,
    });
    const color = colorById.get(calendarId) || "#9aa0a6";
    for (const item of json.items || []) {
      const start = item.start?.dateTime || item.start?.date;
      const end = item.end?.dateTime || item.end?.date;
      if (!start) continue;
      events.push({
        id: `${calendarId}:${item.id}`,
        calendarId,
        title: item.summary || "(sem título)",
        start,
        end: end || start,
        allDay: Boolean(item.start?.date && !item.start?.dateTime),
        htmlLink: item.htmlLink || null,
        color,
        source: "gcal",
      });
    }
  }
  return events;
}

export function friendlyGcalError(err) {
  const code = err?.code || "";
  const msg = String(err?.message || err || "").toLowerCase();
  if (code === "GCAL_SCOPE_MISSING" || msg.includes("scope")) {
    return "O Google não concedeu acesso à agenda. Ao conectar, aceite a permissão “Ver suas agendas”.";
  }
  if (code === "GCAL_TOKEN_MISSING") {
    return "Conecte o Google Agenda para ver seus eventos (opcional).";
  }
  if (code === "GCAL_TOKEN_EXPIRED") {
    return "A conexão com o Google Agenda expirou. Toque em Reconectar Google Agenda.";
  }
  if (msg.includes("access_denied") || msg.includes("cancelled") || msg.includes("canceled")) {
    return "Conexão com o Google Agenda cancelada.";
  }
  if (msg.includes("network") || msg.includes("failed to fetch")) {
    return "Sem conexão para carregar o Google Agenda.";
  }
  return "Não foi possível carregar o Google Agenda. Tente reconectar.";
}
