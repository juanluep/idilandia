// Service Worker de «La Actualización» optimizado para actualizaciones frecuentes y respaldo offline.
const CACHE_ACTUAL = 'la-actualizacion-v2';

const RECURSOS_BASE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './iconos/icon-192.png',
  './iconos/icon-512.png',
  './iconos/icon-maskable-512.png',
  './iconos/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_ACTUAL)
      .then((cache) => cache.addAll(RECURSOS_BASE))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(
          claves.filter((c) => c !== CACHE_ACTUAL).map((antigua) => caches.delete(antigua))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Nunca cachear llamadas a la API del ranking global ni vídeos MP4 (streaming Range en iOS/Android)
  if (url.pathname.includes('/api/') || url.pathname.endsWith('.mp4')) return;

  // Bundles versionados con hash de Vite (/assets/*): inmutables -> caché primero
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then((enCache) => {
        if (enCache) return enCache;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copia = res.clone();
            caches.open(CACHE_ACTUAL).then((c) => c.put(req, copia));
          }
          return res;
        });
      })
    );
    return;
  }

  // HTML, sprites, mapa y manifiesto: red primero (recibe cambios al instante) con respaldo offline
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copia = res.clone();
          const clave = req.mode === 'navigate' ? './index.html' : req;
          caches.open(CACHE_ACTUAL).then((c) => c.put(clave, copia));
        }
        return res;
      })
      .catch(() => caches.match(req.mode === 'navigate' ? './index.html' : req))
  );
});
