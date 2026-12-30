// Pages from before app-version.ts reload once this worker takes over, and leave
// a marker cache to pick that moment themselves. Other pages need no reload.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.has('app-controls-updates').then((controlled) => {
      if (!controlled) return self.skipWaiting();
    }),
  );
});
