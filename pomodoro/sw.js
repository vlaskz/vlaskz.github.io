/* Pomodoro service worker — relative paths for /pomodoro/ subpath */
const CACHE_NAME = "pomodoro-v3";
const ASSETS = [
  "./",
  "./index.html",
  "./fonts.css",
  "./styles.css",
  "./app.js",
  "./db.js",
  "./session-io.js",
  "./config.js",
  "./auth.js",
  "./sync.js",
  "./markdown.js",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./fonts/QGYvz_MVcBeNP4NJtEtq.woff2",
  "./fonts/QGYvz_MVcBeNP4NJuktqQ4E.woff2",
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

  // Don't put cross-origin CDN ESM modules into the offline shell cache blindly;
  // network-first, with cache fallback when available.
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
    /\/(index\.html|app\.js|db\.js|session-io\.js|config\.js|auth\.js|sync\.js|markdown\.js|styles\.css|sw\.js)$/.test(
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
