/* App do SavyGO: sempre busca a versão nova na internet; sem internet, abre a última página salva. */
const C = 'savygo-v1';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => {
    if (res.ok && !u.pathname.endsWith('.json')) { const c = res.clone(); caches.open(C).then(k => k.put(r, c)) }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: r.mode === 'navigate' }).then(m => m || caches.match('/', { ignoreSearch: true }))));
});
