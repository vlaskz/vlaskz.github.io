/** App + Supabase client config (safe to ship in the frontend). */

import { appUrl } from "./routing.js";

export const SUPABASE_URL = "https://zcfchcuoighgdsajedql.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_i1MWgcu4K3kGSrfcQe9-hA_8OEVC-UQ";

/**
 * Provider buttons are shown by default. Live enablement comes from
 * GET /auth/v1/settings (external.*). Disabled providers show "Em breve"
 * and never redirect. Set a flag to false only to hide a button entirely.
 */
export const ENABLE_OAUTH_GOOGLE = true;
export const ENABLE_OAUTH_APPLE = true;
export const ENABLE_OAUTH_GITHUB = true;

export function appRedirectUrl() {
  return appUrl();
}
