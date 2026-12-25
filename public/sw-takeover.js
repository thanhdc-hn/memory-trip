// Pages from before app-update.ts wait for a new service worker to activate by
// itself. Newer pages leave a marker cache and decide the moment themselves.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.has('app-controls-updates').then((controlled) => {
      if (!controlled) return self.skipWaiting();
    }),
  );
});
