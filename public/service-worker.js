const CACHE_NAME = 'sicherodernicht-public-v35';
const APP_SHELL = [
  '/',
  '/index.html',
  '/local-entry.js',
  '/styles.css',
  '/app.js',
  '/requests.js',
  '/motion.js',
  '/stamps.js',
  '/ink.js',
  '/orientation.js',
  '/weather.js',
  '/ink.css',
  '/stamps.css',
  '/design.css',
  '/manifest.webmanifest',
  '/impressum.html',
  '/datenschutz.html',
  '/community-richtlinien.html',
  '/mehr-sicherheit.html',
  '/assets/biss-logo.svg',
  '/icons/icon-180.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/vendor/leaflet/leaflet.css',
  '/vendor/leaflet/leaflet.js'
];

function isAppShellRequest(requestUrl) {
  const pathname = requestUrl.pathname === '' ? '/' : requestUrl.pathname;
  return APP_SHELL.includes(pathname);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith('sicherodernicht-public-') && key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;

  // Data requests must never fall back to the offline page.
  if (requestUrl.pathname.startsWith('/api/')) return;

  if (isAppShellRequest(requestUrl)) {
    event.respondWith(
      fetch(request).then((response) => {
        if (!response || response.status !== 200) return response;
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(requestUrl.pathname, copy));
        return response;
      }).catch(() => (
        caches.match(requestUrl.pathname).then((cached) => cached || caches.match('/index.html'))
      ))
    );
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match(requestUrl.pathname).then((cached) => cached || caches.match('/index.html')))
    );
  }
});
