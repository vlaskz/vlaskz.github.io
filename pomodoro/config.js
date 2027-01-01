/** App + Supabase client config (safe to ship in the frontend). */

export const SUPABASE_URL = "https://zcfchcuoighgdsajedql.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_i1MWgcu4K3kGSrfcQe9-hA_8OEVC-UQ";

/** Flip these after enabling providers in the Supabase dashboard. */
export const ENABLE_OAUTH_GITHUB = false;
export const ENABLE_OAUTH_GOOGLE = false;

export function appRedirectUrl() {
  const path = `${location.origin}${location.pathname.replace(/\/?$/, "/")}`;
  // Prefer /pomodoro/ even if opened as /pomodoro/index.html
  if (path.includes("/pomodoro")) {
    return path.replace(/index\.html$/, "");
  }
  return `${location.origin}/pomodoro/`;
}
