// 04-12-2026: la copia di prova si è spostata da /mobile/ a /test/. Chi aveva il service worker di /mobile/ riceve questo
// al prossimo controllo: butta le copie della vecchia cartella, si toglie di mezzo e ricarica le pagine aperte, che
// trovano il rinvio a /test/ (index.html qui accanto).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('cubo-corse-mobile-')) await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});
