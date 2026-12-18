// Pakeitus failus, padidinkite versiją – telefonai parsisiųs naują programos versiją.
const VERSION = 'p24-v5';
const ASSETS = [
  './', './index.html', './styles.css', './js/app.js', './js/store.js', './manifest.webmanifest',
  './icons/favicon.png', './icons/mark.png', './icons/wordmark.png', './icons/wordmark-dark.png', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Programos failai: iš talpyklos iš karto, fone atnaujinami. Supabase užklausos neliečiamos.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    const key = e.request.mode === 'navigate' ? './index.html' : e.request;
    const cached = await cache.match(key, { ignoreSearch: true });
    const fresh = fetch(e.request).then(r => { if (r.ok) cache.put(key, r.clone()); return r; }).catch(() => cached);
    return cached || fresh;
  }));
});
