// Saves the app on the iPad so it opens without internet.
// The version comes from version.js: raise it there whenever you upload new app files.
// The app registers this file as sw.js?v=<version>, so every version counts as a new worker
// and the iPad really downloads the new files, even while the old ones are still cached.
importScripts('version.js');
const VERSION = 'expobooth-' + (new URL(location.href).searchParams.get('v') || self.EXPOBOOTH_RELEASE.version);
const FILES = ['./', 'index.html', 'version.js', 'style.css', 'app.js', 'db.js', 'csv.js', 'qr.js', 'manifest.webmanifest',
  'icon-180.png', 'icon-192.png', 'icon-512.png', 'pdf.min.js', 'pdf.worker.min.js',
  'jbig2.wasm', 'openjpeg.wasm', 'qcms_bg.wasm', 'jbig2_nowasm_fallback.js', 'openjpeg_nowasm_fallback.js'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache =>
    cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('expobooth-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// The page asks the new version to take over when the user taps "update".
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  // The update check must always ask the internet, never the saved copy.
  if (url.searchParams.has('check')) return;
  event.respondWith(caches.open(VERSION).then(async cache =>
    (await cache.match(event.request, { ignoreSearch: true })) ?? fetch(event.request)));
});
