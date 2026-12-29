// Network first, saved copy when offline or the connection is too slow.
const CACHE = 'stack-racer';
const FILES = ['./', 'index.html', 'town.html', 'shared.css', 'shared.js', 'learn.js', 'manifest.webmanifest', 'car.png', 'cottage.png', 'icon-180.png', 'icon-512.png'];

addEventListener('install', e => {
  skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const { method, url } = e.request;
  if (method !== 'GET' || !url.startsWith(registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (res.ok) e.waitUntil(cache.put(url, res.clone()));
      return res;
    } catch (err) {
      const saved = await cache.match(url, { ignoreSearch: true });
      if (saved) return saved;
      throw err;
    }
  })());
});
