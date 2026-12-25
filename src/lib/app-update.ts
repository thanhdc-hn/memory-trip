import { useEffect } from 'react';

// Applying an update reloads the page, so it waits until no work can be lost.
let holds = 0;
let pendingUpdate: (() => void) | null = null;

function applyIfIdle() {
  if (holds > 0 || !pendingUpdate) return;
  const apply = pendingUpdate;
  pendingUpdate = null;
  apply();
}

export function queueAppUpdate(apply: () => void): void {
  pendingUpdate = apply;
  applyIfIdle();
}

/** Postpones app updates until the returned function is called. */
export function holdAppUpdate(): () => void {
  let released = false;
  holds += 1;
  return () => {
    if (released) return;
    released = true;
    holds -= 1;
    // Lets a follow-up task (e.g. upload after closing the form) take over.
    setTimeout(applyIfIdle, 0);
  };
}

export function useHoldAppUpdate(active: boolean): void {
  useEffect(() => (active ? holdAppUpdate() : undefined), [active]);
}
