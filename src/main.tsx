import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { registerSW } from 'virtual:pwa-register';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import './i18n';
import { queueAppUpdate } from './lib/app-update';
import { persistOptions, queryClient } from './lib/query-client';
import './style.css';

const UPDATE_CHECK_INTERVAL_MS = 60 * 1000; // 1 minute

// Tells the next service worker to wait for this page (public/sw-takeover.js).
if ('caches' in window)
  caches.open('app-controls-updates').catch(() => undefined);

// New versions apply themselves (activate + reload), but only once the user is
// not in the middle of something. See lib/app-update.ts.
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh: () => queueAppUpdate(() => void updateSW(true)),
  onRegisteredSW(swUrl, registration) {
    if (!registration) return;

    const checkForUpdate = async () => {
      if (registration.installing || !navigator.onLine) return;

      try {
        // Bypass HTTP cache so we always see the latest deployed
        // service worker, not a stale cached copy of it.
        const resp = await fetch(swUrl, {
          cache: 'no-store',
          headers: { 'cache-control': 'no-cache' },
        });
        if (resp.status === 200) await registration.update();
      } catch {
        // Network unavailable, ignore and try again next time.
      }
    };

    // Check right away, whenever the app regains focus/visibility (i.e. the
    // user reopens the PWA), and periodically while it stays open.
    void checkForUpdate();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void checkForUpdate();
    });
    window.addEventListener('focus', () => void checkForUpdate());
    setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
    >
      <App />
    </PersistQueryClientProvider>
  </StrictMode>,
);
