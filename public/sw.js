// Service Worker de «La Actualización» para instalación PWA y caché rápida offline.
const CACHE_ACTUAL = 'la-actualizacion-v1';

const RECURSOS_BASE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './iconos/icon-192.png',
  './iconos/icon-512.png',
  './iconos/icon-maskable-512.png',
  './iconos/apple-touch-icon.png',
  './mapa/oficina.jpeg',
  './sprites/ruben.png',
  './sprites/mike.png',
  './sprites/juan.png',
  './sprites/eduardo.png',
  './sprites/enrique.png',
  './sprites/vicky.png',
  './sprites/juanlu.png',
  './sprites/juanlu_robot.png',
  './sprites/pablo.png',
  './sprites/oliver.png',
  './sprites/cesar.png',
  './sprites/quino.png',
  './sprites/balero.png',
  './sprites/dani_urgente.png',
  './sprites/alex_cruzado.png',
  './sprites/don_javier.png',
  './sprites/elefante.png',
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

  // Navegación HTML: red primero para recoger actualizaciones nuevas, con respaldo offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copia = res.clone();
            caches.open(CACHE_ACTUAL).then((c) => c.put('./index.html', copia));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Recursos estáticos (JS, CSS, sprites, mapa): caché primero con actualización en segundo plano
  event.respondWith(
    caches.match(req).then((enCache) => {
      const peticionRed = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copia = res.clone();
            caches.open(CACHE_ACTUAL).then((c) => c.put(req, copia));
          }
          return res;
        })
        .catch(() => enCache);

      return enCache || peticionRed;
    })
  );
});
