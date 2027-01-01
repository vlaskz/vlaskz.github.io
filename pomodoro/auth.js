import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.8/+esm";
import {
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
    github: ENABLE_OAUTH_GITHUB,
    google: ENABLE_OAUTH_GOOGLE,
  };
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

export async function signInWithOAuth(provider) {
  if (provider === "github" && !ENABLE_OAUTH_GITHUB) {
    throw new Error("Login com GitHub ainda não está habilitado.");
  }
  if (provider === "google" && !ENABLE_OAUTH_GOOGLE) {
    throw new Error("Login com Google ainda não está habilitado.");
  }
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: appRedirectUrl(),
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
  if (!user) return { email: "", name: "", avatar: "" };
  const meta = user.user_metadata || {};
  return {
    email: user.email || meta.email || "",
    name: meta.full_name || meta.name || meta.user_name || "",
    avatar: meta.avatar_url || meta.picture || "",
  };
}
