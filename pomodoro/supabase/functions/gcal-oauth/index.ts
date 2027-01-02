/**
 * gcal-oauth — store / refresh / disconnect Google Calendar tokens.
 *
 * Secrets (Dashboard → Edge Functions → Secrets):
 *   GOOGLE_OAUTH_CLIENT_SECRET  (required)
 *   GOOGLE_OAUTH_CLIENT_ID      (required — same Google OAuth client as Supabase Auth)
 *
 * Auto-injected by Supabase:
 *   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
 *
 * POST JSON { action: "store" | "access" | "disconnect" | "status", ... }
 * Authorization: Bearer <user access token>
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const GCAL_SCOPE = "https://www.googleapis.com/auth/calendar.readonly";

type Action = "store" | "access" | "disconnect" | "status";

type Body = {
  action?: Action;
  refresh_token?: string;
  access_token?: string;
  expires_in?: number;
  account_email?: string;
  scope?: string;
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    },
  });
}

function cors() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    },
  });
}

async function refreshGoogleAccessToken(refreshToken: string) {
  const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID") || "";
  const clientSecret = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET") || "";
  if (!clientId || !clientSecret) {
    const err = new Error("GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET not configured");
    (err as Error & { code?: string }).code = "SECRET_MISSING";
    throw err;
  }
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(payload?.error_description || payload?.error || `Google token ${res.status}`);
    (err as Error & { code?: string }).code =
      payload?.error === "invalid_grant" ? "REFRESH_REVOKED" : "REFRESH_FAILED";
    throw err;
  }
  return {
    access_token: String(payload.access_token || ""),
    expires_in: Number(payload.expires_in || 3600),
    scope: payload.scope ? String(payload.scope) : GCAL_SCOPE,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return cors();
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return json({ error: "supabase_env_missing" }, 500);
  }

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return json({ error: "unauthorized" }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: userErr,
  } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: "unauthorized" }, 401);

  const admin = createClient(supabaseUrl, serviceKey);
  let body: Body = {};
  try {
    body = (await req.json()) as Body;
  } catch {
    body = {};
  }
  const action = (body.action || "access") as Action;

  try {
    if (action === "status") {
      const { data } = await admin
        .from("gcal_oauth_tokens")
        .select("account_email, expires_at, updated_at")
        .eq("user_id", user.id)
        .maybeSingle();
      return json({
        connected: Boolean(data),
        account_email: data?.account_email || null,
        expires_at: data?.expires_at || null,
      });
    }

    if (action === "store") {
      const refresh = String(body.refresh_token || "").trim();
      if (!refresh) return json({ error: "refresh_token_required" }, 400);
      const expiresIn = Number(body.expires_in || 3600);
      const expiresAt = body.access_token
        ? new Date(Date.now() + Math.max(60, expiresIn - 60) * 1000).toISOString()
        : null;
      const row = {
        user_id: user.id,
        refresh_token: refresh,
        access_token: body.access_token ? String(body.access_token) : null,
        expires_at: expiresAt,
        account_email: body.account_email ? String(body.account_email) : user.email || null,
        scope: body.scope ? String(body.scope) : GCAL_SCOPE,
        updated_at: new Date().toISOString(),
      };
      const { error } = await admin.from("gcal_oauth_tokens").upsert(row, { onConflict: "user_id" });
      if (error) return json({ error: error.message }, 500);
      return json({
        ok: true,
        access_token: row.access_token,
        expires_at: row.expires_at,
        account_email: row.account_email,
      });
    }

    if (action === "disconnect") {
      const { data } = await admin
        .from("gcal_oauth_tokens")
        .select("access_token, refresh_token")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data?.access_token || data?.refresh_token) {
        const token = data.access_token || data.refresh_token;
        try {
          await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
          });
        } catch {
          /* best-effort revoke */
        }
      }
      await admin.from("gcal_oauth_tokens").delete().eq("user_id", user.id);
      return json({ ok: true });
    }

    // access — return a valid access token, refreshing when needed
    const { data: row, error: readErr } = await admin
      .from("gcal_oauth_tokens")
      .select("refresh_token, access_token, expires_at, account_email")
      .eq("user_id", user.id)
      .maybeSingle();
    if (readErr) return json({ error: readErr.message }, 500);
    if (!row?.refresh_token) {
      return json({ error: "not_connected", code: "NOT_CONNECTED" }, 404);
    }

    const expiresAtMs = row.expires_at ? Date.parse(row.expires_at) : 0;
    const stillValid =
      row.access_token && expiresAtMs && expiresAtMs - Date.now() > 60_000;

    if (stillValid) {
      return json({
        access_token: row.access_token,
        expires_at: row.expires_at,
        account_email: row.account_email || null,
        refreshed: false,
      });
    }

    const refreshed = await refreshGoogleAccessToken(row.refresh_token);
    if (!refreshed.access_token) {
      return json({ error: "empty_access_token", code: "REFRESH_FAILED" }, 502);
    }
    const newExpires = new Date(Date.now() + Math.max(60, refreshed.expires_in - 60) * 1000).toISOString();
    const { error: upErr } = await admin
      .from("gcal_oauth_tokens")
      .update({
        access_token: refreshed.access_token,
        expires_at: newExpires,
        scope: refreshed.scope || GCAL_SCOPE,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);
    if (upErr) return json({ error: upErr.message }, 500);

    return json({
      access_token: refreshed.access_token,
      expires_at: newExpires,
      account_email: row.account_email || null,
      refreshed: true,
    });
  } catch (err) {
    const code = (err as Error & { code?: string })?.code || "ERROR";
    const message = err instanceof Error ? err.message : String(err);
    const status = code === "REFRESH_REVOKED" ? 401 : code === "SECRET_MISSING" ? 503 : 500;
    return json({ error: message, code }, status);
  }
});
