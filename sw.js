const CACHE_NAME = 'trw-field-shell-v1.6.15-rc1';
// Match the versioned URLs in index.html so the first completed install works offline.
const SHELL = [
  './',
  './index.html',
  './styles.css?v=1.6.15-rc1',
  './app.js?v=1.6.15-rc1',
  './client-report.js?v=1.6.15-rc1',
  './config.js?v=1.6.15-rc1',
  './manifest.webmanifest?v=1.6.15-rc1',
  './vendor/leaflet.css?v=1.6.15-rc1',
  './vendor/leaflet.js?v=1.6.15-rc1',
  './vendor/leaflet.markercluster-1.5.3.js',
  './icons/icon-192.png?v=1.6.15-rc1',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-96.png',
  './icons/trw-logo.png',
  './icons/trw-icon.svg?v=1.6.15-rc1'
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('trw-field-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
const shellUrls = new Set(SHELL.map((path) => new URL(path, self.location.href).href));
const excelUrl = new URL('./vendor/exceljs-4.4.0.min.js', self.location.href).href;

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const root = new URL('./', self.location.href);
  const isShellNavigation = request.mode === 'navigate' &&
    (url.pathname === root.pathname || url.pathname === root.pathname + 'index.html');
  if (isShellNavigation) {
    event.respondWith(fetch(request, { cache: 'no-store' }).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match('./index.html')) || Response.error();
    }));
    return;
  }
  if (!shellUrls.has(url.href) && url.href !== excelUrl) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  })());
});
