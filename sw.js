/* 각할모 · 무언의 몰입방 — 오프라인 캐시 (v0.4.1 · 모닥불 소리를 새 장작 녹음으로 교체) */
const CACHE = 'gakhalmo-v0.4.1';
const SHELL = [
  './',
  'index.html',
  'styles.css?v=0.4.1',
  'app.js?v=0.4.1',
  'supabase-config.js?v=0.4.1',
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
// 검색엔진용 파일은 오프라인 필수가 아니라서, 실패해도 설치는 계속된다.
const EXTRA = ['robots.txt', 'sitemap.xml'];
// 몰입 사운드 루프(각 ~530KB) — 오프라인에서도 들을 수 있게 미리 받아 두되,
// 하나가 실패해도 설치 자체는 계속된다.
const MEDIA = [
  'assets/sounds/rain.mp3?v=0.3.2&b=3',
  'assets/sounds/fire.mp3?v=0.4.1&b=4',
  'assets/sounds/cafe.mp3?v=0.3.2&b=3'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL)
        .then(() => Promise.all(EXTRA.map((url) => cache.add(url).catch(() => {}))))
        .then(() => Promise.all(MEDIA.map((url) => cache.add(url).catch(() => {})))))
      .then(() => self.skipWaiting())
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
