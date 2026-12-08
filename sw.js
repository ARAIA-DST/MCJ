const CACHE_NAME = 'trw-field-shell-v1.6.24';
// Match the versioned URLs in index.html so the first completed install works offline.
const SHELL = [
  './',
  './index.html',
  './404.html',
  './styles.css?v=1.6.24',
  './app.js?v=1.6.24',
  './home-dashboard.js?v=1.6.24',
  './home-dashboard.css?v=1.6.24',
  './home-chart.html?v=1.6.24',
  './client-report.js?v=1.6.24',
  './config.js?v=1.6.24',
  './manifest.webmanifest?v=1.6.24',
  './vendor/leaflet.css?v=1.6.24',
  './vendor/leaflet.js?v=1.6.24',
  './vendor/leaflet.markercluster-1.5.3.js',
  './fonts/plus-jakarta-sans-latin.woff2',
  './fonts/plus-jakarta-sans-latin-ext.woff2',
  './icons/icon-192.png?v=1.6.24',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-96.png',
  './icons/trw-logo.png',
  './icons/trw-icon.svg?v=1.6.24'
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('trw-field-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).then((response) => {
    if (response && response.status === 200) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {}));
    }
    return response;
  }).catch(async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    if (cached) return cached;
    if (event.request.mode !== 'navigate') return Response.error();
    const scope = new URL(self.registration.scope);
    const home = url.pathname === scope.pathname || url.pathname === new URL('index.html', scope).pathname;
    const page = await cache.match(home ? './index.html' : './404.html');
    if (!page || home) return page || Response.error();
    return new Response(page.body, { status: 404, statusText: 'Not Found', headers: page.headers });
  }));
});
