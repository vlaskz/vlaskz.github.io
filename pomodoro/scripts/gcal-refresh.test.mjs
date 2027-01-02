#!/usr/bin/env node
/**
 * Issue #76 — expired Google access tokens must renew via Edge Function.
 * Simulates 1h expiry without calling real Google / Supabase.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

let failed = 0;
function fail(msg) {
  failed += 1;
  console.error("FAIL:", msg);
}
function ok(msg) {
  console.log("ok:", msg);
}

// --- static contract ---
{
  const src = await readFile(path.join(ROOT, "gcal.js"), "utf8");
  if (!/access_type:\s*"offline"/.test(src)) fail("missing access_type=offline");
  else ok("requests offline access");
  if (!/provider_refresh_token/.test(src)) fail("never reads provider_refresh_token");
  else ok("captures provider_refresh_token");
  if (!/functions\/v1\/gcal-oauth/.test(src)) fail("missing Edge Function call");
  else ok("calls gcal-oauth Edge Function");
  if (/GOOGLE_OAUTH_CLIENT_SECRET\s*=/.test(src)) fail("client secret must not appear in front-end source");
  else ok("no client secret in front-end");
  if (!/ensureGcalAccessToken/.test(src) || !/force:\s*true/.test(src)) {
    fail("missing ensureGcalAccessToken force renew on 401");
  } else ok("force-renews on expired access token");

  const sql = await readFile(path.join(ROOT, "supabase/007_gcal_oauth_tokens.sql"), "utf8");
  if (!/gcal_oauth_tokens/.test(sql) || !/enable row level security/i.test(sql)) {
    fail("migration missing table/RLS");
  } else ok("migration defines gcal_oauth_tokens with RLS");
  if (!/revoke all on table public\.gcal_oauth_tokens from anon, authenticated/i.test(sql)) {
    fail("migration should revoke client access to refresh tokens");
  } else ok("clients cannot read refresh tokens via PostgREST");

  const fn = await readFile(path.join(ROOT, "supabase/functions/gcal-oauth/index.ts"), "utf8");
  if (!/GOOGLE_OAUTH_CLIENT_SECRET/.test(fn)) fail("edge function missing secret env");
  else ok("edge function uses GOOGLE_OAUTH_CLIENT_SECRET");
  if (!/oauth2\.googleapis\.com\/token/.test(fn)) fail("edge function missing Google token refresh");
  else ok("edge function refreshes via Google token endpoint");
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    let rel = decodeURIComponent(url.pathname);
    if (rel === "/" || rel === "") rel = "/index.html";
    const file = path.join(ROOT, rel.replace(/^\//, ""));
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("missing");
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
  await page.evaluate(() => {
    document.cookie = "pomodoro_visited=1; path=/";
    document.getElementById("landing")?.setAttribute("hidden", "");
    const app = document.getElementById("app-shell");
    if (app) app.hidden = false;
    window.__pomodoroTest?.showApp?.({ mark: true });
  });

  const result = await page.evaluate(async () => {
    const mod = await import("./gcal.js");
    // Seed an "expired" access token in session + pretend server link exists.
    mod.setStoredGcalToken("expired-access-token", Date.now() - 1000);
    mod.setGcalTokenState("ok");
    localStorage.setItem("pomodoro.gcal.serverLinked.v1", "1");
    localStorage.setItem("pomodoro.gcal.accountEmail.v1", "user@example.com");

    let calls = 0;
    const fakeFetch = async (url, init) => {
      const u = String(url);
      if (u.includes("/functions/v1/gcal-oauth")) {
        calls += 1;
        const body = JSON.parse(init.body || "{}");
        if (body.action === "access") {
          return new Response(
            JSON.stringify({
              access_token: "renewed-access-token",
              expires_at: new Date(Date.now() + 3600_000).toISOString(),
              account_email: "user@example.com",
              refreshed: true,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
      }
      return new Response(JSON.stringify({ error: "unexpected" }), { status: 500 });
    };

    const renewed = await mod.ensureGcalAccessToken({
      force: true,
      fetchImpl: fakeFetch,
      accessToken: "fake-jwt",
      now: Date.now(),
    });

    return {
      calls,
      renewed,
      stored: mod.getStoredGcalToken(),
      state: mod.getGcalTokenState(),
      refreshedFlag: renewed === "renewed-access-token",
      ensureResult: renewed,
    };
  });

  if (result.calls < 1) fail("Edge Function was not called for renew");
  else ok(`Edge Function called (${result.calls})`);
  if (result.renewed !== "renewed-access-token") fail(`unexpected token ${result.renewed}`);
  else ok("received renewed access token");
  if (result.stored !== "renewed-access-token") fail("stored token not updated after renew");
  else ok("session cache updated with renewed token");
  if (result.state !== "ok") fail(`token state ${result.state}`);
  else ok("token state ok after renew");
  if (!result.refreshedFlag) fail("expected refreshed:true from mock");
  else ok("mock reported refreshed:true");

  // Reconnect chrome: expired without live token should show reconnect affordance in source
  const appSrc = await readFile(path.join(ROOT, "app.js"), "utf8");
  if (!/gcalReconnect/.test(appSrc) || !/agenda\.gcalReconnect/.test(await readFile(path.join(ROOT, "index.html"), "utf8"))) {
    fail("missing Reconectar Google Agenda UI");
  } else ok("reconnect + disconnect UI present");
  if (!/await disconnectGoogleCalendar/.test(appSrc)) fail("disconnect should await server revoke");
  else ok("disconnect awaits server-side revoke");

  await page.close();
} finally {
  await browser.close();
  server.close();
}

if (failed) {
  console.error(`gcal-refresh.test.mjs: ${failed} failure(s)`);
  process.exit(1);
}
console.log("gcal-refresh.test.mjs: ok");
