/* ═══════════════════════════════════════════════════════════════
   Hands & Head — Service Worker (sw.js)
   Automatic Cache Purge & Self-Healing Decommissioning Worker
   ═══════════════════════════════════════════════════════════════ */

const CACHE_VERSION = 'nexos-seller-os-v6-20261208';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        if (typeof caches !== 'undefined') {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
      } catch (err) {
        console.debug('[SW] Cache clearing notice:', CACHE_VERSION, err);
      }
      try {
        const clients = await self.clients.matchAll({ type: 'window' });
        for (const client of clients) {
          client.postMessage({ type: 'SW_UNREGISTERED', version: CACHE_VERSION });
        }
        await self.registration.unregister();
      } catch (err) {
        console.debug('[SW] Unregister notice:', CACHE_VERSION, err);
      }
    })()
  );
});

self.addEventListener('fetch', () => {
  // Direct network pass-through with zero stale cache interception
});
