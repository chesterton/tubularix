/* Tubularix sin conexión. Con conexión se pide siempre la última versión, porque para jugar online los dos
   necesitan la misma; la copia guardada solo se usa si la red falla o tarda demasiado. */
const CACHE = 'tubularix-{{build}}', PAGE = 'tubularix.html', WAIT = 4000;
const FILES = [PAGE, 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'icon-180.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  // Las copias viejas se borran sin esperar: mientras esto no acaba, la página no puede cargarse.
  caches.keys().then(keys => keys.filter(k => k.startsWith('tubularix-') && k !== CACHE).forEach(k => caches.delete(k)));
  e.waitUntil(self.clients.claim());
});

async function page(e) {
  const cache = await caches.open(CACHE), saved = await cache.match(PAGE);
  const fresh = fetch(PAGE, { cache: 'no-cache' }).then(async r => {
    if (!r.ok) throw new Error(r.status);
    // Se descarga entera antes de guardarla, para que recargar a medias no deje nada pendiente.
    const body = await r.blob(), copy = () => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    await cache.put(PAGE, copy());
    return copy();
  });
  if (!saved) return fresh;
  e.waitUntil(fresh.catch(() => {}));
  return Promise.race([fresh, new Promise(done => setTimeout(done, WAIT, saved.clone()))]).catch(() => saved);
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), base = new URL('./', self.location);
  if (e.request.method !== 'GET' || url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  const name = url.pathname.slice(base.pathname.length);
  if (e.request.mode === 'navigate' && (name === '' || name === 'index.html' || name === PAGE)) e.respondWith(page(e));
  else if (FILES.includes(name) && name !== PAGE) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r ?? fetch(e.request)));
});
