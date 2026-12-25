import { useEffect } from 'react';

import { useOutboxStore } from './outbox-store';

/** Sends waiting memories now and whenever the app may be back online. */
export function useOutbox(teamId: string | null) {
  const items = useOutboxStore((s) => s.items);
  const sendingId = useOutboxStore((s) => s.sendingId);
  const open = useOutboxStore((s) => s.open);
  const flush = useOutboxStore((s) => s.flush);

  useEffect(() => {
    if (!teamId) return;
    void open(teamId);

    const onVisible = () => {
      if (document.visibilityState === 'visible') void flush();
    };
    const onOnline = () => void flush();
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [teamId, open, flush]);

  return { items, sendingId };
}
