import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.8/+esm";
import {
  ENABLE_OAUTH_APPLE,
  ENABLE_OAUTH_GITHUB,
  ENABLE_OAUTH_GOOGLE,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
  appRedirectUrl,
} from "./config.js";

/** @type {import('@supabase/supabase-js').SupabaseClient | null} */
let client = null;

/** @type {{ google: boolean, apple: boolean, github: boolean } | null} */
let providerCache = null;
let providerCacheAt = 0;
let providerCachePromise = null;
const PROVIDER_CACHE_MS = 60_000;

export function getSupabase() {
  if (client) return client;
  client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
  });
  return client;
}

/** Local feature flags — hide a button entirely only when explicitly false. */
export function oauthFlags() {
  return {
    google: ENABLE_OAUTH_GOOGLE,
    apple: ENABLE_OAUTH_APPLE,
    github: ENABLE_OAUTH_GITHUB,
  };
}

export const PROVIDER_LABELS = {
  google: "Google",
  apple: "Apple",
  github: "GitHub",
};

function providerDisabledError(provider) {
  const err = new Error("provider is not enabled");
  err.code = "PROVIDER_DISABLED";
  err.provider = provider;
  return err;
}

function settingsUnavailableError() {
  const err = new Error("Não foi possível verificar os provedores de login. Tente novamente.");
  err.code = "SETTINGS_UNAVAILABLE";
  return err;
}

/**
 * Public Auth settings: which external providers are enabled in the project.
 * Cached briefly so the UI can update automatically once a provider is turned on.
 * @param {{ force?: boolean }} [opts]
 */
export async function fetchExternalProviders(opts = {}) {
  const force = Boolean(opts.force);
  const now = Date.now();
  if (!force && providerCache && now - providerCacheAt < PROVIDER_CACHE_MS) {
    return providerCache;
  }
  if (!force && providerCachePromise) return providerCachePromise;

  providerCachePromise = (async () => {
    const url = `${SUPABASE_URL}/auth/v1/settings?ts=${Date.now()}`;
    const res = await fetch(url, {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`settings ${res.status}`);
    const json = await res.json();
    const external = json?.external || {};
    const next = {
      google: Boolean(external.google),
      apple: Boolean(external.apple),
      github: Boolean(external.github),
    };
    providerCache = next;
    providerCacheAt = Date.now();
    return next;
  })();

  try {
    return await providerCachePromise;
  } finally {
    providerCachePromise = null;
  }
}

/**
 * @param {'google'|'apple'|'github'} provider
 * @param {{ force?: boolean }} [opts]
 * @returns {Promise<boolean>} true if enabled; throws SETTINGS_UNAVAILABLE if settings cannot be loaded
 */
export async function isProviderEnabled(provider, opts = {}) {
  const flags = oauthFlags();
  if (flags[provider] === false) return false;
  const external = await fetchExternalProviders(opts);
  return Boolean(external[provider]);
}

/**
 * Best-effort snapshot for UI (may be null before first successful fetch).
 */
export function cachedExternalProviders() {
  return providerCache;
}

export async function getSession() {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function getUser() {
  const session = await getSession();
  return session?.user ?? null;
}

export function onAuthChange(callback) {
  const supabase = getSupabase();
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
  return () => data.subscription.unsubscribe();
}

/**
 * Map Supabase/auth errors to friendly pt-BR copy.
 * @param {unknown} err
 * @param {{ provider?: string }} [ctx]
 */
export function friendlyAuthError(err, ctx = {}) {
  const raw =
    (err && typeof err === "object" && "message" in err && String(err.message)) ||
    (err instanceof Error ? err.message : String(err || ""));
  const msg = raw.toLowerCase();
  const provider = ctx.provider
    ? PROVIDER_LABELS[ctx.provider] || ctx.provider
    : err && typeof err === "object" && "provider" in err
      ? PROVIDER_LABELS[err.provider] || err.provider
      : null;

  if (err && typeof err === "object" && err.code === "SETTINGS_UNAVAILABLE") {
    return "Sem conexão para verificar o login social. Tente de novo quando estiver online.";
  }

  if (
    msg.includes("provider is not enabled") ||
    msg.includes("unsupported provider") ||
    (msg.includes("validation_failed") && msg.includes("provider")) ||
    msg.includes("unsupported provider: provider is not enabled")
  ) {
    return provider
      ? `Login com ${provider} ainda não está disponível.`
      : "Este provedor de login ainda não está disponível.";
  }

  if (msg.includes("access_denied") || msg.includes("user cancelled") || msg.includes("canceled")) {
    return "Login cancelado.";
  }

  if (msg.includes("invalid login credentials") || msg.includes("invalid credentials")) {
    return "E-mail ou senha inválidos.";
  }
  if (msg.includes("email not confirmed") || msg.includes("confirm your email") || msg.includes("email_not_confirmed")) {
    return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  }
  if (msg.includes("user already registered") || msg.includes("already been registered") || msg.includes("already registered")) {
    return "Este e-mail já está cadastrado. Tente entrar ou recuperar a senha.";
  }
  if (msg.includes("password should be at least") || msg.includes("weak") || msg.includes("password is too short")) {
    return "Senha fraca. Use pelo menos 6 caracteres.";
  }
  if (msg.includes("rate limit") || msg.includes("too many requests") || msg.includes("over_email_send_rate_limit")) {
    return "Muitas tentativas. Aguarde um pouco e tente de novo.";
  }
  if (msg.includes("email address") && msg.includes("invalid")) {
    return "Informe um e-mail válido.";
  }
  if (msg.includes("signup is disabled")) {
    return "Cadastro por e-mail está desativado no momento.";
  }
  if (msg.includes("same password") || msg.includes("new password should be different")) {
    return "A nova senha deve ser diferente da atual.";
  }
  if (msg.includes("network") || msg.includes("failed to fetch")) {
    return "Sem conexão. Verifique a internet e tente novamente.";
  }
  if (msg.includes("otp") && msg.includes("expired")) {
    return "O link expirou. Solicite um novo.";
  }

  // Keep short non-technical fallback
  if (raw && raw.length < 140 && !/[{}]|stack|supabase/i.test(raw)) {
    return raw;
  }
  return "Não foi possível concluir. Tente novamente.";
}

export function isProviderDisabledError(err) {
  const msg = String(err?.message || err || "").toLowerCase();
  return (
    err?.code === "PROVIDER_DISABLED" ||
    msg.includes("provider is not enabled") ||
    msg.includes("unsupported provider") ||
    (msg.includes("validation_failed") && msg.includes("provider"))
  );
}

export async function signInWithPassword(email, password) {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(email || "").trim(),
    password: String(password || ""),
  });
  if (error) throw error;
  return data;
}

export async function signUpWithPassword(email, password) {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signUp({
    email: String(email || "").trim(),
    password: String(password || ""),
    options: {
      emailRedirectTo: appRedirectUrl(),
    },
  });
  if (error) throw error;
  return data;
}

export async function signInWithMagicLink(email) {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signInWithOtp({
    email: String(email || "").trim(),
    options: {
      emailRedirectTo: appRedirectUrl(),
    },
  });
  if (error) throw error;
  return data;
}

export async function requestPasswordReset(email) {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.resetPasswordForEmail(String(email || "").trim(), {
    redirectTo: appRedirectUrl(),
  });
  if (error) throw error;
  return data;
}

export async function updatePassword(newPassword) {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.updateUser({
    password: String(newPassword || ""),
  });
  if (error) throw error;
  return data;
}

/**
 * Start OAuth only when the provider is confirmed enabled.
 * Uses skipBrowserRedirect so a disabled provider never navigates to the raw JSON error page.
 * @param {'google'|'apple'|'github'} provider
 */
export async function signInWithOAuth(provider) {
  const flags = oauthFlags();
  if (flags[provider] === false) throw providerDisabledError(provider);

  let enabled;
  try {
    enabled = await isProviderEnabled(provider, { force: true });
  } catch {
    throw settingsUnavailableError();
  }
  if (!enabled) throw providerDisabledError(provider);

  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: appRedirectUrl(),
      // Critical: never auto-navigate; we decide after validating the response.
      skipBrowserRedirect: true,
    },
  });
  if (error) throw error;
  if (!data?.url) {
    throw new Error("Não foi possível iniciar o login social.");
  }

  // Re-check immediately before leaving the page.
  try {
    const stillEnabled = await isProviderEnabled(provider, { force: true });
    if (!stillEnabled) throw providerDisabledError(provider);
  } catch (err) {
    if (isProviderDisabledError(err) || err?.code === "SETTINGS_UNAVAILABLE") throw err;
    throw settingsUnavailableError();
  }

  location.assign(data.url);
  return data;
}

export async function signOut() {
  const supabase = getSupabase();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export function userDisplay(user) {
  if (!user) return { email: "", name: "", avatar: "", initials: "?" };
  const meta = user.user_metadata || {};
  const email = user.email || meta.email || "";
  const name = meta.full_name || meta.name || meta.user_name || "";
  const source = name || email || "?";
  const parts = source.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  const initials = (parts[0]?.[0] || "?") + (parts[1]?.[0] || parts[0]?.[1] || "");
  return {
    email,
    name,
    avatar: meta.avatar_url || meta.picture || "",
    initials: initials.toUpperCase().slice(0, 2),
  };
}

/** Detect recovery / invite hash params after redirect. */
export function getAuthRedirectType() {
  const hash = location.hash.replace(/^#/, "");
  const search = location.search.replace(/^\?/, "");
  const params = new URLSearchParams(hash.includes("=") ? hash : search);
  return params.get("type") || params.get("event") || "";
}

/**
 * Read OAuth/auth errors from query or hash, return a friendly message, and clean the URL.
 * @returns {string | null}
 */
export function consumeAuthRedirectError() {
  const hashRaw = (location.hash || "").replace(/^#/, "");
  const searchRaw = (location.search || "").replace(/^\?/, "");
  const hashParams = new URLSearchParams(hashRaw.includes("=") ? hashRaw : "");
  const searchParams = new URLSearchParams(searchRaw);

  const error =
    searchParams.get("error") ||
    searchParams.get("error_code") ||
    hashParams.get("error") ||
    hashParams.get("error_code");
  const description =
    searchParams.get("error_description") ||
    searchParams.get("msg") ||
    hashParams.get("error_description") ||
    hashParams.get("msg") ||
    "";

  if (!error && !/provider is not enabled|unsupported provider|validation_failed/i.test(description)) {
    return null;
  }

  // Clean sensitive/error params from the address bar.
  const cleanHash = (() => {
    if (!hashRaw) return "";
    if (!hashRaw.includes("=")) return `#${hashRaw}`;
    ["error", "error_code", "error_description", "msg"].forEach((key) => hashParams.delete(key));
    const next = hashParams.toString();
    return next ? `#${next}` : "#app";
  })();
  const url = new URL(location.href);
  url.searchParams.delete("error");
  url.searchParams.delete("error_code");
  url.searchParams.delete("error_description");
  url.searchParams.delete("msg");
  history.replaceState(null, "", `${url.pathname}${url.search}${cleanHash}`);

  const combined = `${error || ""} ${description || ""}`.trim();
  return friendlyAuthError(new Error(combined || "provider is not enabled"));
}
