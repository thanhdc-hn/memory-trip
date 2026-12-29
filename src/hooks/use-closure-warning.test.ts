import { act, renderHook } from '@testing-library/react';
import dayjs from 'dayjs';
import { beforeEach, describe, expect, it } from 'vitest';

import type { PublicTeam } from '@/services/public-team.service';

import { useClosureWarning } from './use-closure-warning';

const team = (values: Partial<PublicTeam> = {}) =>
  ({
    id: 'team-1',
    is_locked: false,
    close_at: dayjs().add(1, 'day').toISOString(),
    ...values,
  }) as PublicTeam;

beforeEach(() => localStorage.clear());

describe('useClosureWarning', () => {
  it('opens once, then stays quiet for 6 hours', () => {
    const current = team();
    const { result, unmount } = renderHook(() => useClosureWarning(current));
    expect(result.current.open).toBe(true);
    act(() => result.current.dismiss());
    expect(result.current.open).toBe(false);
    unmount();

    expect(
      renderHook(() => useClosureWarning(current)).result.current.open,
    ).toBe(false);

    localStorage.setItem(
      'closure-warning-shown:team-1',
      String(dayjs().subtract(7, 'hour').valueOf()),
    );
    expect(
      renderHook(() => useClosureWarning(current)).result.current.open,
    ).toBe(true);
  });

  it.each([
    ['no trip yet', null],
    ['no closing date', team({ close_at: null })],
    ['a closed trip', team({ is_locked: true, is_closed: true })],
    ['a past date', team({ close_at: '2020-01-01T00:00:00Z' })],
  ])('stays closed with %s', (_, value) => {
    expect(renderHook(() => useClosureWarning(value)).result.current.open).toBe(
      false,
    );
  });
});
