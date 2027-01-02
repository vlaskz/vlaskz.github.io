/* SOS service worker — relative paths for /pomodoro/ subpath (URL kept stable). */
const CACHE_NAME = "pomodoro-9a3bb45bbc";
const ASSETS = [
  "./",
  "./index.html",
  "./fonts.css",
  "./styles.css",
  "./app.js",
  "./build-id.js",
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
  "./foco-idle.js",
  "./edital.js",
  "./edital-parse.js",
  "./edital-panel.js",
  "./ciclo.js",
  "./revisoes.js",
  "./manifest.webmanifest",
  "./icons/logo.svg",
  "./icons/logo-simple.svg",
  "./icons/pdf-crow.svg",
  "./icons/pdf-crow.png",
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
  "./assets/landing/focus-light-pt-BR.webp",
  "./assets/landing/focus-light-en.webp",
  "./assets/landing/focus-light-es.webp",
  "./assets/landing/focus-dark-pt-BR.webp",
  "./assets/landing/focus-dark-en.webp",
  "./assets/landing/focus-dark-es.webp",
  "./assets/landing/focus-mobile-light-pt-BR.webp",
  "./assets/landing/focus-mobile-light-en.webp",
  "./assets/landing/focus-mobile-light-es.webp",
  "./assets/landing/focus-mobile-dark-pt-BR.webp",
  "./assets/landing/focus-mobile-dark-en.webp",
  "./assets/landing/focus-mobile-dark-es.webp",
  "./assets/landing/agenda-light-pt-BR.webp",
  "./assets/landing/agenda-light-en.webp",
  "./assets/landing/agenda-light-es.webp",
  "./assets/landing/agenda-dark-pt-BR.webp",
  "./assets/landing/agenda-dark-en.webp",
  "./assets/landing/agenda-dark-es.webp",
  "./assets/landing/docs-light-pt-BR.webp",
  "./assets/landing/docs-light-en.webp",
  "./assets/landing/docs-light-es.webp",
  "./assets/landing/docs-dark-pt-BR.webp",
  "./assets/landing/docs-dark-en.webp",
  "./assets/landing/docs-dark-es.webp",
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
  // Stay waiting until the page asks to activate, so an open session can
  // finish autosave and the owner can confirm the update.
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data === "SKIP_WAITING" || data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function isSupabaseRequest(url) {
  return (
    url.hostname.endsWith("supabase.co") ||
    url.pathname.includes("/auth/v1") ||
    url.hostname.includes("supabase")
  );
}

function isNetworkFirst(request, url) {
  if (request.mode === "navigate") return true;
  if (url.pathname.endsWith("/")) return true;
  return /\.(?:html|js|css|webmanifest)$/.test(url.pathname);
}

async function matchCached(request) {
  const exact = await caches.match(request);
  if (exact) return exact;
  return caches.match(request, { ignoreSearch: true });
}

async function networkFirst(request) {
  try {
    // Revalidate with the origin. GitHub Pages sends max-age=600, and the
    // default fetch cache would otherwise keep serving the previous deploy.
    const response = await fetch(request, { cache: "no-cache" });
    if (response && response.status === 200) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  } catch (err) {
    const cached = await matchCached(request);
    if (cached) return cached;
    if (request.mode === "navigate") {
      const shell = await caches.match("./index.html", { ignoreSearch: true });
      if (shell) return shell;
    }
    throw err;
  }
}

async function cacheFirst(request) {
  const cached = await matchCached(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.status === 200 && response.type !== "opaque") {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
  }
  return response;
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

  if (isNetworkFirst(request, url)) {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(
    cacheFirst(request).catch(() => caches.match("./index.html", { ignoreSearch: true }))
  );
});
