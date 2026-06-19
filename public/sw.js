// NARL offline service worker — caches the app shell and vendor assets.
const CACHE = "narl-shell-v3";
const SHELL = [
  "/",
  "/index.html",
  "/login.html",
  "/signup.html",
  "/style.css",
  "/script.js",
  "/sw-register.js",
  "/narl_logo.jpeg",
  "/background_narl.jpeg",
  "/vendor/vendor.js",
  "/vendor/vendor.css",
  "/vendor/webfonts/fa-solid-900.woff2",
  "/vendor/webfonts/fa-regular-400.woff2",
  "/vendor/webfonts/fa-brands-400.woff2",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => null)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Don't cache Supabase API / auth calls
  if (url.hostname.endsWith("supabase.co")) return;

  // Same-origin: stale-while-revalidate
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(req, { ignoreSearch: true });
        const network = fetch(req)
          .then((res) => {
            if (res && res.status === 200 && res.type === "basic") {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  // Cross-origin GET: cache-first fallback
  e.respondWith(
    caches.match(req).then((c) => c || fetch(req).catch(() => c))
  );
});
