import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useEffectStore } from '@/store/effect.store';

import { SnowCap } from './snow-cap';
import { snowCapPath } from './snow-cap-path';

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
}

beforeEach(() => {
  mockReducedMotion(false);
  useEffectStore.setState({ selection: 'snow', previewSelection: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
  useEffectStore.setState({ selection: 'auto', previewSelection: null });
  localStorage.clear();
});

describe('SnowCap', () => {
  const ledge = (root: HTMLElement) => root.querySelector('[data-snow-ledge]');
  const cap = (root: HTMLElement) => root.querySelector('.mt-snow-cap');

  it('piles up while it snows and melts when the effect changes', () => {
    const { container } = render(<SnowCap seed={1} tilt={-2} />);
    expect(cap(container)).toHaveAttribute('data-snowing', 'true');
    expect(ledge(container)).toHaveAttribute('data-snow-ledge', '-2');

    act(() => useEffectStore.setState({ selection: 'rain' }));
    expect(cap(container)).toHaveAttribute('data-snowing', 'false');
    expect(ledge(container)).toBeNull();
  });

  it.each([
    ['off', 'off'],
    ['sun', 'sun'],
    ['rain', 'slow'],
    ['lanterns', 'slow'],
  ] as const)('after %s is chosen, melts at the speed "%s"', (next, melt) => {
    const { container } = render(<SnowCap seed={1} tilt={0} />);
    act(() => useEffectStore.setState({ selection: next }));
    expect(cap(container)).toHaveAttribute('data-snowing', 'false');
    expect(cap(container)).toHaveAttribute('data-melt', melt);
  });

  it('stays bare when the user prefers reduced motion', () => {
    mockReducedMotion(true);
    const { container } = render(<SnowCap seed={1} tilt={0} />);
    expect(cap(container)).toHaveAttribute('data-snowing', 'false');
    expect(ledge(container)).toBeNull();
  });
});

describe('snowCapPath', () => {
  it('keeps the shape of a card and varies between cards', () => {
    expect(snowCapPath(7)).toBe(snowCapPath(7));
    expect(snowCapPath(7)).not.toBe(snowCapPath(8));
    expect(snowCapPath(7)).not.toContain('NaN');
  });
});
