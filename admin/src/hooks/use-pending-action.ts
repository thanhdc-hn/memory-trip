import { useCallback, useState } from 'react';

/** Tracks whether an action is running. `run` resolves to `false` if it failed. */
export function usePendingAction() {
  const [isPending, setIsPending] = useState(false);

  const run = useCallback(async (action: () => unknown): Promise<boolean> => {
    setIsPending(true);
    try {
      await action();
      return true;
    } catch {
      // useTeams has already shown the error in a toast.
      return false;
    } finally {
      setIsPending(false);
    }
  }, []);

  return { isPending, run };
}
