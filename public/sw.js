// Service worker Garage.
// Шаг 1: оффлайн-кэш оболочки. Push-уведомления (iOS 16.4+, установка на экран «Домой») добавим отдельным шагом.
const CACHE = 'garage-v3';
// Пути относительно sw.js: сайт может жить в подпапке (GitHub Pages: /garage/).
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'cars/sonata-grey.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== location.origin || url.pathname.includes('/api/') || url.pathname.endsWith('/version.json')) return;
  // Сеть в приоритете, кэш на случай оффлайна. Страницу всегда сверяем с сервером, а не с кэшем браузера.
  e.respondWith(
    fetch(request, request.mode === 'navigate' ? { cache: 'no-cache' } : undefined)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        return res;
      })
      .catch(() => caches.match(request).then((r) => r || caches.match('./')))
  );
});
