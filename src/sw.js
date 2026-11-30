// Service worker para la versión web (PWA). En la APK los archivos ya van dentro de la app.
// La lista PRECACHE la rellena scripts/prepare-android.mjs al preparar la compilación.
const VERSION = 'pictomaru-1.15.0';
const PRECACHE = [/*PRECACHE*/];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(['./', ...PRECACHE])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('pictomaru-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // Solo archivos propios de la app. Nunca se cachean respuestas de otros dominios.
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => req.mode === 'navigate' ? caches.match('./index.html') : Response.error())));
});
