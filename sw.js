/* App do SavyGO: sempre busca a versão nova na internet; sem internet, abre a última página salva. */
const C = 'savygo-v1';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  /* Firebase (versão fixa no endereço): guarda para a Living Dex abrir sem internet */
  if (r.method === 'GET' && u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) return e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(C).then(k => k.put(r, c)) } return res })));
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  /* Página e scripts: sempre confere no servidor se mudou (sem esperar os 10 min do cache do GitHub); se não mudou, não baixa de novo */
  const nv = r.mode === 'navigate' || /\.(js|css|html)$/.test(u.pathname) || u.pathname === '/';
  e.respondWith(fetch(r, nv ? { cache: 'no-cache' } : undefined).then(res => {
    if (res.ok && !u.pathname.endsWith('.json')) { const c = res.clone(); caches.open(C).then(k => k.put(r, c)) }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: r.mode === 'navigate' }).then(m => m || caches.match('/', { ignoreSearch: true }))));
});
/* Aviso de troca para a Living Dex (mandado pelo robô avisos.js via Firebase Cloud Messaging) */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() } catch (x) { }
  const m = d.data || d.notification || d;
  e.waitUntil(self.registration.showNotification(m.title || 'SavyGO', { body: m.body || '', icon: 'img/app/icone-192.png', badge: 'img/app/icone-192.png', tag: m.tag || 'savygo', data: { url: m.url || '/' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || '/', location.origin).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(w => w.url.startsWith(location.origin)); return c ? c.navigate(url).then(w => (w || c).focus()) : clients.openWindow(url) }));
});