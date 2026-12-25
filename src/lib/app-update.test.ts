import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { holdAppUpdate, queueAppUpdate } from '@/lib/app-update';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('app update', () => {
  it('applies immediately when idle', () => {
    const apply = vi.fn();
    queueAppUpdate(apply);
    expect(apply).toHaveBeenCalledOnce();
  });

  it('waits for every hold, then applies once', () => {
    const apply = vi.fn();
    const releaseForm = holdAppUpdate();
    queueAppUpdate(apply);
    // The upload starts as the form closes.
    releaseForm();
    const releaseUpload = holdAppUpdate();
    releaseForm();
    vi.runAllTimers();
    expect(apply).not.toHaveBeenCalled();

    releaseUpload();
    vi.runAllTimers();
    expect(apply).toHaveBeenCalledOnce();
  });
});
