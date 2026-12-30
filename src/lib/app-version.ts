import { queueAppUpdate } from './app-update';

const CHECK_INTERVAL_MS = 60 * 1000;
const FETCH_TIMEOUT_MS = 30 * 1000;
const RETRY_RELOAD_MS = 10 * 60 * 1000;
const LAST_RELOAD_KEY = 'app-update-reload';

// Also used by the service worker (see vite.config.ts).
const SHELL_CACHE = 'app-shell';
const SHELL_URL = '/index.html';

interface UpdateOptions {
  reload: () => void;
  /** Loads the code of the screens that must open offline. */
  loadOfflineScreens: () => Promise<unknown>;
}

const assetsIn = (html: string): string[] =>
  html.match(/\/assets\/[^"']+/g) ?? [];

const isLoaded = (asset: string) =>
  !!document.querySelector(`[src="${asset}"], [href="${asset}"]`);

/** Goes through the service worker, which keeps a copy. */
async function fetchAsset(asset: string): Promise<void> {
  const resp = await fetch(asset);
  if (!resp.ok) throw new Error(`${asset}: ${resp.status}`);
}

// Reloading can bring back the old version (slow network, CDN not up to date).
// Waiting before the next try prevents a reload loop.
function triedRecently(version: string): boolean {
  const last = sessionStorage.getItem(LAST_RELOAD_KEY);
  if (!last) return false;
  const { version: tried, at } = JSON.parse(last);
  return tried === version && Date.now() - at < RETRY_RELOAD_MS;
}

function controlledByServiceWorker(): Promise<void> {
  const { serviceWorker } = navigator;
  if (serviceWorker.controller) return Promise.resolve();
  return new Promise((resolve) =>
    serviceWorker.addEventListener('controllerchange', () => resolve(), {
      once: true,
    }),
  );
}

export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;

  // Set by earlier versions, see public/sw-takeover.js.
  void caches
    .delete('app-controls-updates')
    .then(() => navigator.serviceWorker.register('/sw.js'))
    .then(({ waiting }) => waiting?.postMessage({ type: 'SKIP_WAITING' }))
    .catch((err) => console.warn('Service worker unavailable:', err));
}

/**
 * Reloads the page when a new version is deployed, once the user is not in the
 * middle of something. Returns a function that stops watching.
 */
export function watchForUpdates({
  reload,
  loadOfflineScreens,
}: UpdateOptions): () => void {
  let checking = false;
  let offlineCopy: 'none' | 'saving' | 'saved' = 'none';

  // index.html is stored last, so the offline copy is never missing files.
  const saveOfflineCopy = async (html: string) => {
    if (offlineCopy !== 'none' || !('serviceWorker' in navigator)) return;
    offlineCopy = 'saving';
    try {
      await loadOfflineScreens();
      await controlledByServiceWorker();
      const loaded = performance
        .getEntriesByType('resource')
        .map(({ name }) => new URL(name))
        .filter(({ origin }) => origin === window.location.origin)
        .map(({ pathname }) => pathname)
        .filter((path) => path.startsWith('/assets/'));
      await Promise.all(
        [...new Set([...assetsIn(html), ...loaded])].map(fetchAsset),
      );
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(
        SHELL_URL,
        new Response(html, {
          headers: { 'Content-Type': 'text/html; charset=UTF-8' },
        }),
      );
      offlineCopy = 'saved';
    } catch (err) {
      offlineCopy = 'none';
      console.warn('Could not save the app for offline use:', err);
    }
  };

  const check = async () => {
    if (checking || !navigator.onLine) return;
    checking = true;
    try {
      const resp = await fetch(SHELL_URL, {
        cache: 'no-store',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!resp.ok) return;
      const html = await resp.text();
      const assets = assetsIn(html);
      // Not our page, e.g. the login page of a public Wi-Fi.
      if (assets.length === 0) return;

      if (assets.every(isLoaded)) {
        void saveOfflineCopy(html);
        return;
      }

      const version = assets.join();
      if (triedRecently(version)) return;
      // Downloaded first, so the reload itself is quick.
      await Promise.all(assets.map(fetchAsset));
      queueAppUpdate(() => {
        sessionStorage.setItem(
          LAST_RELOAD_KEY,
          JSON.stringify({ version, at: Date.now() }),
        );
        reload();
      });
    } catch {
      // Network unavailable, the next check tries again.
    } finally {
      checking = false;
    }
  };

  const onCheck = () => void check();
  const onVisible = () => {
    if (document.visibilityState === 'visible') onCheck();
  };

  onCheck();
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', onCheck);
  // A screen failed to load: its file may be gone after a deploy.
  window.addEventListener('vite:preloadError', onCheck);
  const timer = setInterval(onCheck, CHECK_INTERVAL_MS);

  return () => {
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('focus', onCheck);
    window.removeEventListener('vite:preloadError', onCheck);
    clearInterval(timer);
  };
}
