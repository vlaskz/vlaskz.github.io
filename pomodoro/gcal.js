/**
 * Google Calendar readonly client.
 *
 * Cause (#76): Supabase `provider_token` is a short-lived Google access token (~1h)
 * stored only in sessionStorage. After reload / session refresh / expiry the Agenda
 * connection drops. Fix: request offline access, persist `provider_refresh_token` on
 * the server (RLS-locked table via Edge Function), and renew access tokens there.
 * Client secret never ships in this repo — only Edge Function secret
 * `GOOGLE_OAUTH_CLIENT_SECRET` (+ `GOOGLE_OAUTH_CLIENT_ID`).
 */

import { getSupabase, getSession } from "./auth.js";
import { appRedirectUrl, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";
import { t } from "./i18n.js";

const GCAL_SCOPE = "https://www.googleapis.com/auth/calendar.readonly";
const TOKEN_KEY = "pomodoro.gcal.providerToken.v1";
const EXPIRES_KEY = "pomodoro.gcal.accessExpires.v1";
const CALENDARS_KEY = "pomodoro.gcal.calendars.v1";
const ENABLED_KEY = "pomodoro.gcal.enabled.v1";
const SELECTED_KEY = "pomodoro.gcal.selected.v1";
const ACCOUNT_KEY = "pomodoro.gcal.accountEmail.v1";
const SERVER_LINKED_KEY = "pomodoro.gcal.serverLinked.v1";

/** @type {string | null} */
let memoryToken = null;
/** @type {number} epoch ms when memory/session access token expires */
let memoryExpiresAt = 0;
/** @type {'ok' | 'missing' | 'expired'} */
let tokenState = "missing";
/** @type {Promise<string | null> | null} */
let renewInflight = null;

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

function isServerLinked() {
  return localStorage.getItem(SERVER_LINKED_KEY) === "1";
}

function setServerLinked(on) {
  localStorage.setItem(SERVER_LINKED_KEY, on ? "1" : "0");
}

export function getStoredGcalToken() {
  if (memoryToken) return memoryToken;
  try {
    memoryToken = sessionStorage.getItem(TOKEN_KEY);
    const exp = Number(sessionStorage.getItem(EXPIRES_KEY) || 0);
    memoryExpiresAt = Number.isFinite(exp) ? exp : 0;
  } catch {
    memoryToken = null;
    memoryExpiresAt = 0;
  }
  return memoryToken;
}

export function setStoredGcalToken(token, expiresAtMs = 0) {
  memoryToken = token || null;
  memoryExpiresAt = token && expiresAtMs ? expiresAtMs : 0;
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
      if (expiresAtMs) sessionStorage.setItem(EXPIRES_KEY, String(expiresAtMs));
      else sessionStorage.removeItem(EXPIRES_KEY);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(EXPIRES_KEY);
    }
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
  if (tokenState === "expired") return "expired";
  if (isServerLinked() || getGcalAccountEmail()) return "expired";
  return "missing";
}

export function setGcalTokenState(state) {
  tokenState = state === "expired" || state === "ok" ? state : "missing";
}

export function getGcalAccountEmail() {
  try {
    return sessionStorage.getItem(ACCOUNT_KEY) || localStorage.getItem(ACCOUNT_KEY) || "";
  } catch {
    return "";
  }
}

export function setGcalAccountEmail(email) {
  try {
    if (email) {
      sessionStorage.setItem(ACCOUNT_KEY, String(email));
      localStorage.setItem(ACCOUNT_KEY, String(email));
    } else {
      sessionStorage.removeItem(ACCOUNT_KEY);
      localStorage.removeItem(ACCOUNT_KEY);
    }
  } catch {
    /* ignore */
  }
}

/**
 * Call the gcal-oauth Edge Function. Used by production and by tests (injectable).
 * @param {{ action: string, [k: string]: unknown }} body
 * @param {{ fetchImpl?: typeof fetch, accessToken?: string }} [opts]
 */
export async function callGcalOAuthFunction(body, opts = {}) {
  const fetchImpl = opts.fetchImpl || fetch;
  let accessToken = opts.accessToken || "";
  if (!accessToken) {
    const session = await getSession();
    accessToken = session?.access_token || "";
  }
  if (!accessToken) {
    const err = new Error(t("gcal.err.connect"));
    err.code = "GCAL_AUTH_REQUIRED";
    throw err;
  }
  const res = await fetchImpl(`${SUPABASE_URL}/functions/v1/gcal-oauth`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error || `gcal-oauth ${res.status}`);
    err.code = json?.code || (res.status === 404 ? "NOT_CONNECTED" : "GCAL_FN_ERROR");
    err.status = res.status;
    throw err;
  }
  return json;
}

/**
 * Persist provider_refresh_token on the server (never keep it in localStorage).
 */
export async function storeGcalRefreshOnServer(session) {
  const refresh = session?.provider_refresh_token || null;
  const access = session?.provider_token || null;
  if (!refresh) return null;
  const email =
    session?.user?.email || session?.user?.user_metadata?.email || getGcalAccountEmail() || "";
  const result = await callGcalOAuthFunction({
    action: "store",
    refresh_token: refresh,
    access_token: access || undefined,
    expires_in: 3600,
    account_email: email || undefined,
    scope: GCAL_SCOPE,
  });
  setServerLinked(true);
  if (result?.access_token) {
    const exp = result.expires_at ? Date.parse(result.expires_at) : Date.now() + 55 * 60 * 1000;
    setStoredGcalToken(result.access_token, exp);
    setGcalTokenState("ok");
  } else if (access) {
    setStoredGcalToken(access, Date.now() + 55 * 60 * 1000);
    setGcalTokenState("ok");
  }
  if (email) setGcalAccountEmail(email);
  return result;
}

/**
 * Obtain a valid access token: memory/session if still fresh, else Edge Function renew.
 * @param {{ force?: boolean, fetchImpl?: typeof fetch, now?: number }} [opts]
 */
export async function ensureGcalAccessToken(opts = {}) {
  const now = opts.now ?? Date.now();
  const existing = getStoredGcalToken();
  const fresh = existing && memoryExpiresAt && memoryExpiresAt - now > 60_000;
  if (!opts.force && fresh) {
    setGcalTokenState("ok");
    return existing;
  }
  if (renewInflight) return renewInflight;

  renewInflight = (async () => {
    try {
      // Prefer server refresh (survives reload / >1h).
      try {
        const json = await callGcalOAuthFunction(
          { action: "access" },
          { fetchImpl: opts.fetchImpl, accessToken: opts.accessToken }
        );
        if (json?.access_token) {
          const exp = json.expires_at ? Date.parse(json.expires_at) : now + 55 * 60 * 1000;
          setStoredGcalToken(json.access_token, exp);
          setServerLinked(true);
          setGcalTokenState("ok");
          if (json.account_email) setGcalAccountEmail(json.account_email);
          return json.access_token;
        }
      } catch (err) {
        if (err?.code === "REFRESH_REVOKED" || err?.code === "NOT_CONNECTED") {
          setServerLinked(false);
          setStoredGcalToken(null);
          setGcalTokenState("expired");
          throw err;
        }
        // Fall through to session provider_token for first-connect / offline secrets.
      }

      const session = await getSession();
      if (session?.provider_refresh_token) {
        await storeGcalRefreshOnServer(session);
      }
      const token = session?.provider_token || getStoredGcalToken();
      if (token) {
        setStoredGcalToken(token, now + 55 * 60 * 1000);
        setGcalTokenState("ok");
        return token;
      }
      setGcalTokenState(isServerLinked() || getGcalAccountEmail() ? "expired" : "missing");
      return null;
    } finally {
      renewInflight = null;
    }
  })();

  return renewInflight;
}

export async function refreshGcalTokenFromSession() {
  const session = await getSession();
  if (session?.provider_refresh_token) {
    try {
      await storeGcalRefreshOnServer(session);
    } catch (err) {
      console.warn("gcal store refresh failed", err);
    }
  }
  const token = session?.provider_token || null;
  if (token) {
    setStoredGcalToken(token, Date.now() + 55 * 60 * 1000);
    setGcalTokenState("ok");
    const email = session?.user?.email || session?.user?.user_metadata?.email || "";
    if (email) setGcalAccountEmail(email);
  }
  return token;
}

/**
 * Probe server link status after login (restores reconnect chrome without access token).
 */
export async function syncGcalConnectionStatus() {
  try {
    const json = await callGcalOAuthFunction({ action: "status" });
    if (json?.connected) {
      setServerLinked(true);
      if (json.account_email) setGcalAccountEmail(json.account_email);
      if (!getStoredGcalToken()) setGcalTokenState("expired");
      return json;
    }
  } catch {
    /* ignore */
  }
  return null;
}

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
    throw new Error(t("gcal.err.start"));
  }
  if (data?.url) {
    window.location.assign(data.url);
    return { redirected: true };
  }
  const session = await getSession();
  if (session?.provider_refresh_token) {
    await storeGcalRefreshOnServer(session);
  }
  const token = await ensureGcalAccessToken();
  if (!token) {
    const err = new Error(t("gcal.err.scope"));
    err.code = "GCAL_SCOPE_MISSING";
    throw err;
  }
  return { redirected: false, token };
}

export async function disconnectGoogleCalendar() {
  try {
    await callGcalOAuthFunction({ action: "disconnect" });
  } catch (err) {
    console.warn("gcal disconnect server", err);
  }
  clearGcalToken();
  setGcalAccountEmail("");
  setGcalLayerEnabled(false);
  setServerLinked(false);
  try {
    sessionStorage.removeItem(CALENDARS_KEY);
  } catch {
    /* ignore */
  }
}

async function gcalFetch(path, params = {}) {
  let token = await ensureGcalAccessToken();
  if (!token) {
    const err = new Error(t("gcal.err.connect"));
    err.code = "GCAL_TOKEN_MISSING";
    throw err;
  }
  const url = new URL(`https://www.googleapis.com/calendar/v3/${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v != null && v !== "") url.searchParams.set(k, String(v));
  }
  let res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401 || res.status === 403) {
    // Access token expired — force server renew once.
    token = await ensureGcalAccessToken({ force: true });
    if (!token) {
      setStoredGcalToken(null);
      setGcalTokenState("expired");
      const err = new Error(t("gcal.err.expired"));
      err.code = "GCAL_TOKEN_EXPIRED";
      throw err;
    }
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
  }
  if (res.status === 401 || res.status === 403) {
    setStoredGcalToken(null);
    setGcalTokenState("expired");
    const err = new Error(t("gcal.err.expired"));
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
        title: item.summary || t("docs.untitledParen"),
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
    return t("gcal.err.scopeFriendly");
  }
  if (code === "GCAL_TOKEN_MISSING" || code === "NOT_CONNECTED" || code === "GCAL_AUTH_REQUIRED") {
    return t("gcal.err.missingFriendly");
  }
  if (code === "GCAL_TOKEN_EXPIRED" || code === "REFRESH_REVOKED") {
    return t("gcal.err.expiredFriendly");
  }
  if (code === "SECRET_MISSING") {
    return t("gcal.err.secretMissing");
  }
  if (msg.includes("access_denied") || msg.includes("cancelled") || msg.includes("canceled")) {
    return t("gcal.err.cancelled");
  }
  if (msg.includes("network") || msg.includes("failed to fetch")) {
    return t("gcal.err.network");
  }
  return t("gcal.err.load");
}
