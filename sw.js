// Offline-Unterstützung: zuerst Netz, damit Aktualisierungen sofort ankommen; ohne Netz aus dem Zwischenspeicher.
const CACHE = 'elemental-defense-v3.0.0';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest'])).then(() => self.skipWaiting())); });
// Nur eigene alte Zwischenspeicher löschen: Unter github.io teilen sich alle Projekte eines Kontos denselben Ursprung.
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('elemental-defense-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || Response.error())));
});
