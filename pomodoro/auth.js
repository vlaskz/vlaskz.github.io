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
  const provider = ctx.provider ? PROVIDER_LABELS[ctx.provider] || ctx.provider : null;

  if (
    msg.includes("provider is not enabled") ||
    msg.includes("unsupported provider") ||
    msg.includes("validation_failed") && msg.includes("provider")
  ) {
    return provider
      ? `Login com ${provider} ainda não está disponível.`
      : "Este provedor de login ainda não está disponível.";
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

export async function signInWithOAuth(provider) {
  const flags = oauthFlags();
  if (provider === "github" && !flags.github) {
    const err = new Error("provider is not enabled");
    err.code = "PROVIDER_DISABLED";
    throw err;
  }
  if (provider === "google" && !flags.google) {
    const err = new Error("provider is not enabled");
    err.code = "PROVIDER_DISABLED";
    throw err;
  }
  if (provider === "apple" && !flags.apple) {
    const err = new Error("provider is not enabled");
    err.code = "PROVIDER_DISABLED";
    throw err;
  }

  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: appRedirectUrl(),
      skipBrowserRedirect: false,
    },
  });
  if (error) throw error;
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
