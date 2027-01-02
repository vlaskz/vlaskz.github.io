/* SOS service worker — relative paths for /pomodoro/ subpath (URL kept stable). */
const CACHE_NAME = "pomodoro-v64";
const ASSETS = [
  "./",
  "./index.html",
  "./fonts.css",
  "./styles.css",
  "./app.js",
  "./db.js",
  "./session-io.js",
  "./session-plan.js",
  "./config.js",
  "./auth.js",
  "./sync.js",
  "./markdown.js",
  "./katex-runtime.js",
  "./notes-query.js",
  "./notes-export.js",
  "./theme-colors.js",
  "./export-formats.js",
  "./i18n.js",
  "./obsidian-parse.js",
  "./wiki-resolve.js",
  "./wiki-render.js",
  "./documents-vault.js",
  "./routing.js",
  "./notes-editor.js",
  "./note-images.js",
  "./alerts.js",
  "./ui-dialog.js",
  "./agenda.js",
  "./gcal.js",
  "./context-menu.js",
  "./dados-panel.js",
  "./manifest.webmanifest",
  "./icons/logo.svg",
  "./icons/logo-simple.svg",
  "./icons/favicon.svg",
  "./icons/icon.svg",
  "./icons/favicon.ico",
  "./icons/favicon-16.png",
  "./icons/favicon-32.png",
  "./icons/favicon-48.png",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./icons/brand-crow.png",
  "./icons/brand-crow-512.png",
  "./fonts/manrope-400.woff2",
  "./fonts/manrope-500.woff2",
  "./fonts/manrope-600.woff2",
  "./fonts/manrope-700.woff2",
  "./fonts/manrope-ext-400.woff2",
  "./fonts/manrope-ext-700.woff2",
  "./fonts/JetBrainsMono-Medium.woff2",
  "./fonts/JetBrainsMono-Bold.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

function isSupabaseRequest(url) {
  return (
    url.hostname.endsWith("supabase.co") ||
    url.pathname.includes("/auth/v1") ||
    url.hostname.includes("supabase")
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never cache Supabase API / auth traffic.
  if (isSupabaseRequest(url)) {
    event.respondWith(fetch(request));
    return;
  }

  // CDN ESM modules (TipTap, marked, turndown, supabase): network-first, cache for offline.
  if (url.origin !== self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  const isAppShell =
    url.pathname.endsWith("/") ||
    /\/(index\.html|app\.js|db\.js|session-io\.js|session-plan\.js|config\.js|auth\.js|sync\.js|markdown\.js|katex-runtime\.js|notes-query\.js|notes-export\.js|theme-colors\.js|export-formats\.js|i18n\.js|obsidian-parse\.js|wiki-resolve\.js|wiki-render\.js|documents-vault\.js|routing\.js|notes-editor\.js|note-images\.js|alerts\.js|ui-dialog\.js|agenda\.js|gcal\.js|context-menu\.js|dados-panel\.js|styles\.css|sw\.js)$/.test(
      url.pathname
    );

  if (isAppShell) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (!response || response.status !== 200 || response.type === "opaque") {
            return response;
          }
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
