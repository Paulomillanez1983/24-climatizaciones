// Version del cache. Subirla cuando cambie el HTML o el CSS no es opcional:
// es lo que hace que el navegador instale este archivo de nuevo.
const CACHE = '24-climatizaciones-v48';
const ASSETS = [
  './',
  './index.html',
  './presupuesto/',
  './tecnicos/',
  './lib/pricing.js',
  './admin/',
  './factory/',
  './clients/',
  './portal/',
  './analytics.html',
  './googleb079afa0a804acaa.html',
  './icon.svg',
  './manifest.webmanifest',
  './robots.txt',
  './sitemap.xml',
  './llms.txt',
  './assets/flow/presupuesto-5-min.webp',
  './assets/flow/ruta-tecnico.webp',
  './assets/flow/fotos-servicio.webp',
  './assets/flow/whatsapp-solicitud.webp',
  './assets/brands/ariston.svg',
  './assets/brands/bgh.svg',
  './assets/brands/carrier.svg',
  './assets/brands/daikin.svg',
  './assets/brands/electrolux.svg',
  './assets/brands/hitachi.svg',
  './assets/brands/lg.svg',
  './assets/brands/midea.svg',
  './assets/brands/philco.svg',
  './assets/brands/rheem.svg',
  './assets/brands/samsung.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).catch(() => null));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

function esDocumento(request) {
  if (request.mode === 'navigate') return true;
  const acepta = request.headers.get('accept') || '';
  return acepta.includes('text/html');
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  // El HTML va a la red primero: si el visitante tiene una version vieja en
  // cache, igual ve el contenido actual. El cache queda solo como respaldo
  // para cuando no hay conexion.
  if (esDocumento(event.request)) {
    event.respondWith(
      fetch(event.request)
        .then(respuesta => {
          if (respuesta && respuesta.ok) {
            const copia = respuesta.clone();
            caches.open(CACHE).then(cache => cache.put(event.request, copia)).catch(() => {});
          }
          return respuesta;
        })
        .catch(() =>
          caches.match(event.request).then(cacheada => cacheada || caches.match('./index.html'))
        )
    );
    return;
  }

  // Los estaticos (imagenes, fuentes, marcas) siguen saliendo del cache.
  event.respondWith(
    caches.match(event.request).then(cacheada => {
      if (cacheada) return cacheada;
      return fetch(event.request).then(respuesta => {
        if (respuesta && respuesta.ok) {
          const copia = respuesta.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copia)).catch(() => {});
        }
        return respuesta;
      }).catch(() => cacheada);
    })
  );
});
