// Offline first: answer from the saved copy at once, and refresh that copy from the network in the
// background, so a new version shows up the next time the game is opened with internet.
const CACHE = 'bsbs-__VERSION__';
const FILES = ['./', 'index.html', 'cats.js', 'manifest.webmanifest', 'fonts/baloo-bhaijaan-2-arabic-wght-normal.woff2', 'fonts/baloo-bhaijaan-2-latin-wght-normal.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const saved = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => saved);
    return saved || fresh;
  }));
});
