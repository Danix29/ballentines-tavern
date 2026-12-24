// Service Worker de la versión web/PWA. En el APK no se registra nunca (ver src/services/pwa.ts).
// VERSION y PRECACHE se sustituyen al construir (vite.config.ts).
const VERSION = '__SW_VERSION__';
const PRECACHE = self.__PRECACHE__ || [];
const CACHE = `bt-${VERSION}`;
const NEVER = ['generativelanguage.googleapis.com', 'supabase.co', 'api.github.com', 'githubusercontent.com', 'github.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => /^bt-\d/.test(k) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') void self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || NEVER.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      // La página se sirve desde la misma versión que sus ficheros; la nueva llega al activar otro Service Worker.
      const hit = await cache.match(request.mode === 'navigate' ? './index.html' : request, { ignoreSearch: true, ignoreVary: true }); // ignoreVary: un 'Vary: Origin' del host impediría hallar los módulos sin red
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') cache.put(request, response.clone()).catch(() => undefined); // sin espacio en la caché: se sirve igual
      return response;
    }),
  );
});
