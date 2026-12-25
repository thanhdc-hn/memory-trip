import { QueryClient } from '@tanstack/react-query';
import type {
  PersistQueryClientOptions,
  PersistedClient,
} from '@tanstack/react-query-persist-client';
import { createStore, del, get, set } from 'idb-keyval';

const DAY_MS = 24 * 60 * 60 * 1000;
const SAVE_DELAY_MS = 1000;
const CACHE_KEY = 'trip';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

/**
 * Options for trip data that stays readable offline. Opt-in, so admin data
 * (which includes team passwords) is never written to disk.
 */
export const offlineQuery = {
  gcTime: Infinity,
  meta: { offline: true },
} as const;

// Opened on first use so importing this file has no side effects.
let store: ReturnType<typeof createStore> | null = null;
const cacheStore = () =>
  (store ??= createStore('memory-trip-cache', 'queries'));

let latest: PersistedClient | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function save() {
  saveTimer = null;
  if (latest) {
    set(CACHE_KEY, latest, cacheStore()).catch((err) =>
      console.warn('Could not save trip for offline use:', err),
    );
  }
}

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  maxAge: 60 * DAY_MS,
  buster: '1',
  persister: {
    persistClient: (client) => {
      latest = client;
      saveTimer ??= setTimeout(save, SAVE_DELAY_MS);
    },
    restoreClient: () => get<PersistedClient>(CACHE_KEY, cacheStore()),
    removeClient: () => del(CACHE_KEY, cacheStore()),
  },
  hydrateOptions: { defaultOptions: { queries: { gcTime: Infinity } } },
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      query.meta?.offline === true && query.state.data !== undefined,
    shouldDehydrateMutation: () => false,
  },
};

export async function clearOfflineCache(): Promise<void> {
  queryClient.clear();
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  latest = null;
  await del(CACHE_KEY, cacheStore());
}
