/** App + Supabase client config (safe to ship in the frontend). */

import { appUrl } from "./routing.js";

export const SUPABASE_URL = "https://zcfchcuoighgdsajedql.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_i1MWgcu4K3kGSrfcQe9-hA_8OEVC-UQ";

/**
 * Provider buttons are shown by default. If a provider is not enabled in
 * Supabase yet, the UI catches the error and shows a friendly toast.
 * Set a flag to false only if you want to hide that button entirely.
 */
export const ENABLE_OAUTH_GOOGLE = true;
export const ENABLE_OAUTH_APPLE = true;
export const ENABLE_OAUTH_GITHUB = true;

export function appRedirectUrl() {
  return appUrl();
}
