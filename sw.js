// Service worker: rende l'app installabile e utilizzabile offline.
// All'apertura i file dell'app arrivano subito dalla copia salvata sul telefono (apertura istantanea),
// e intanto vengono ricontrollati sul server in sottofondo. Ogni versione nuova cambia questo file:
// il telefono la scarica tutta all'apertura e l'app si ricarica da sola (vedi 'controllerchange' in index.html).
// Le chiamate a Firebase non passano mai dalla cache.
const CACHE = 'luludex-v165';
const SHELL = ['./', 'index.html', 'config.js', 'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('luludex-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    const nav = req.mode === 'navigate';
    const key = nav ? 'index.html' : req;
    const fresh = fetch(nav ? 'index.html' : req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(key, copy)); }
      return res;
    });
    // prima la copia salvata (istantanea), altrimenti la rete; l'aggiornamento in sottofondo vale per l'apertura successiva
    e.respondWith(caches.match(key, { ignoreSearch: nav }).then(r => r || caches.match(req, { ignoreSearch: true })).then(r => {
      if (r) { e.waitUntil(fresh.catch(() => {})); return r; }
      return fresh.catch(() => caches.match('index.html'));
    }));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
    })));
  }
});
