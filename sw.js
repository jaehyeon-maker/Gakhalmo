/* 각할모 · 무언의 몰입방 — 오프라인 캐시 (v0.2 · Supabase Realtime) */
const CACHE = 'gakhalmo-v0.2.1';
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'supabase-config.js',
  'manifest.json',
  'assets/avatars/sm/real-cat.webp',
  'assets/avatars/sm/real-monkey.webp',
  'assets/avatars/sm/real-duck.webp',
  'assets/avatars/sm/real-bunny.webp',
  'assets/avatars/sm/real-dog.webp',
  'assets/avatars/sm/real-alien.webp',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/favicon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put('index.html', copy));
          return res;
        })
        .catch(() => caches.match('index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
