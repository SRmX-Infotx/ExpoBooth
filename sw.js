// Service worker: red primero (siempre pide la versión más reciente al servidor),
// caché solo si no hay conexión. Nunca guarda redirecciones ni páginas de inicio de sesión.
const CACHE = 'vacaciones-v2.1.3';
const ASSETS = ['./', './index.html', './manifest.json', './icon.svg', './icon-180.png', './icon-512.png',
                './config.js', './pdf-form.js', './vendor/pdf-lib.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(a =>
    fetch(a, { cache: 'no-cache', credentials: 'include' })
      .then(r => { if (r.ok && r.type === 'basic') return c.put(a, r); }).catch(() => {})
  ))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // 'no-cache' = el navegador confirma con GitHub Pages si hay una versión nueva antes de usar su copia
  const net = req.mode === 'navigate'
    ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
    : fetch(req, { cache: req.cache === 'no-store' ? 'no-store' : 'no-cache' });
  e.respondWith(
    net.then(r => {
      if (r.ok && r.type === 'basic' && !r.redirected && !new URL(req.url).searchParams.has('check')) {
        const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy));
      }
      return r;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(m => m || caches.match('./index.html')))
  );
});
