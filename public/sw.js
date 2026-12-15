/* AquaTwin service worker: lets the installed app start instantly and open offline.
   Pages: network first, falling back to the cached app shell.
   Hashed build assets, icons and images: cache first.
   Map tiles and other cross-origin requests are left to the browser. */
const VERSION = 'aquatwin-v1';
const BUILD_ASSETS = []; // filled in at build time by vite.config.js
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/images/overview-plant.webp'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll([...SHELL, ...BUILD_ASSETS])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // network first (so new releases arrive), but fall back to the cached shell when offline,
    // on a server error, or when the network takes too long, so the installed app always opens
    event.respondWith(
      (async () => {
        const cached = () => caches.match('/index.html', { ignoreVary: true }).then((r) => r || caches.match('/', { ignoreVary: true }));
        try {
          const res = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 4000))]);
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put('/index.html', copy));
            return res;
          }
          return (await cached()) || res;
        } catch {
          return (await cached()) || Response.error();
        }
      })(),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/images/')) {
    event.respondWith(
      caches.match(req, { ignoreVary: true, ignoreSearch: true }).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
