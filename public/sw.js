const CACHE_NAME = 'kanjisensei-pwa-v7';
const FONT_CACHE_NAME = 'kanjisensei-fonts-v1';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== FONT_CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

function fetchWithTimeout(req, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('SW network timeout')), timeoutMs);
    fetch(req)
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never cache live API responses so Leaderboard, Announcements & Auth stay fresh
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Cache Google Fonts stylesheets & font files so Japanese/Vietnamese typography stays crisp offline
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkUpdate = fetch(req)
            .then((res) => {
              if (res && res.ok) cache.put(req, res.clone()).catch(() => undefined);
              return res;
            })
            .catch(() => cached);
          return cached || networkUpdate;
        })
      )
    );
    return;
  }

  // Same-origin App Shell & Navigation: fast 2.2s network race with instant offline cache fallback
  // Ensures < 2.2s launch even while Render Free sleeps and 0ms launch in Airplane Mode!
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cachedExact = await cache.match(req);
        const cachedShell = cachedExact || (req.mode === 'navigate' ? await cache.match('/index.html') : null);

        // Background fetch always runs to refresh cache once server responds
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              cache.put(req, res.clone()).catch(() => undefined);
              if (req.mode === 'navigate') {
                cache.put('/index.html', res.clone()).catch(() => undefined);
              }
            }
            return res;
          })
          .catch(() => null);

        if (cachedShell) {
          // Wait up to 2.2s for fresh network response; if slow/offline, serve cached app immediately!
          try {
            const fastRes = await fetchWithTimeout(req, 2200);
            if (fastRes && fastRes.status === 200) {
              cache.put(req, fastRes.clone()).catch(() => undefined);
              if (req.mode === 'navigate') {
                cache.put('/index.html', fastRes.clone()).catch(() => undefined);
              }
              return fastRes;
            }
          } catch {
            // Fall through to instant cached copy while background refresh continues
          }
          event.waitUntil(networkPromise);
          return cachedShell;
        }

        const fresh = await networkPromise;
        if (fresh) return fresh;
        return (await cache.match('/index.html')) || new Response('Offline', { status: 503 });
      })
    );
  }
});
