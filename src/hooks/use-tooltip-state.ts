import { useSyncExternalStore } from 'react';

import storage from '@/utils/storage.ts';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissTooltip(key: string): void {
  storage.set(key, true);
  listeners.forEach((listener) => listener());
}

export function useTooltipState(key: string) {
  const isDismissed = useSyncExternalStore(
    subscribe,
    () => !!storage.get<boolean>(key),
  );
  return { showTooltip: !isDismissed, dismiss: () => dismissTooltip(key) };
}
