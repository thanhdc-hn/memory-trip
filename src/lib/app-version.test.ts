import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { holdAppUpdate } from '@/lib/app-update';
import { watchForUpdates } from '@/lib/app-version';

const page = (version: string) =>
  `<script type="module" src="/assets/index-${version}.js"></script>`;

const reload = vi.fn();
const loadOfflineScreens = vi.fn(() => Promise.resolve());
const put = vi.fn(() => Promise.resolve());
let served: string;
let missing: string[];
let stop: () => void;

const settle = () => vi.advanceTimersByTimeAsync(0);
const nextCheck = () => vi.advanceTimersByTimeAsync(60_000);
const start = () => {
  stop = watchForUpdates({ reload, loadOfflineScreens });
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  sessionStorage.clear();
  document.head.innerHTML = page('v1');
  served = page('v1');
  missing = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === '/index.html'
        ? new Response(served)
        : new Response('', { status: missing.includes(url) ? 404 : 200 }),
    ),
  );
  vi.stubGlobal('caches', { open: async () => ({ put }) });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { controller: {} },
  });
});

afterEach(() => {
  stop();
  Reflect.deleteProperty(navigator, 'serviceWorker');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('watchForUpdates', () => {
  it('keeps the page and saves one offline copy while the version is current', async () => {
    start();
    await settle();
    await nextCheck();
    expect(reload).not.toHaveBeenCalled();
    expect(put).toHaveBeenCalledOnce();
  });

  it('reloads once a new version is deployed', async () => {
    start();
    await settle();
    served = page('v2');
    await nextCheck();
    expect(fetch).toHaveBeenCalledWith('/assets/index-v2.js');
    expect(reload).toHaveBeenCalledOnce();
  });

  it('waits until the user is done', async () => {
    const release = holdAppUpdate();
    served = page('v2');
    start();
    await settle();
    expect(reload).not.toHaveBeenCalled();
    release();
    await settle();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('does not loop when the reload brings back the old version', async () => {
    served = page('v2');
    start();
    await settle();
    stop();
    start();
    await settle();
    expect(reload).toHaveBeenCalledOnce();

    await vi.advanceTimersByTimeAsync(11 * 60_000);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('checks at once when a screen fails to load', async () => {
    start();
    await settle();
    served = page('v2');
    window.dispatchEvent(new Event('vite:preloadError'));
    await settle();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('ignores a page that is not the app', async () => {
    served = '<h1>Wi-Fi login</h1>';
    start();
    await settle();
    expect(reload).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('stays on the old version while the new files are not available', async () => {
    served = page('v2');
    missing = ['/assets/index-v2.js'];
    start();
    await settle();
    expect(reload).not.toHaveBeenCalled();
  });

  it('retries the offline copy if a file could not be saved', async () => {
    missing = ['/assets/index-v1.js'];
    start();
    await settle();
    expect(put).not.toHaveBeenCalled();
    missing = [];
    await nextCheck();
    expect(put).toHaveBeenCalledOnce();
  });
});
