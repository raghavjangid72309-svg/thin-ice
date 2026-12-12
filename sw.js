// Offline support: cache the app itself, use network-first for weather data.
const CACHE = 'thin-ice-v2';
const SHELL = [
  './', 'index.html', 'style.css', 'ice.js', 'vortex.js', 'app.js', 'icon.svg', 'manifest.json',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Map tiles: don't cache (too many), just try the network.
  if (url.hostname.includes('tile.openstreetmap.org')) return;
  // Weather + geocoding: network first, fall back to cache.
  if (url.hostname.includes('open-meteo.com')) {
    e.respondWith(
      fetch(e.request)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
        .catch(() => caches.match(e.request))
    );
    return;
  }
  // Fonts: cache the first time they load, then serve from cache (works offline).
  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
    e.respondWith(
      caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
        const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
      }))
    );
    return;
  }
  // App shell: cache first.
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
