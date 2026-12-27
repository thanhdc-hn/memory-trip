import { afterEach, describe, expect, it, vi } from 'vitest';

import { findLanding, measureLedges } from './ledges';

const flat = { left: 100, right: 300, y: 200, slope: 0 };

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('findLanding', () => {
  it('lands only when the fall crosses the edge', () => {
    expect(findLanding([flat], 150, 195, 205)).toBe(200);
    expect(findLanding([flat], 150, 180, 190)).toBeNull();
    expect(findLanding([flat], 150, 201, 210)).toBeNull();
  });

  it('misses beside the card', () => {
    expect(findLanding([flat], 99, 195, 205)).toBeNull();
    expect(findLanding([flat], 301, 195, 205)).toBeNull();
  });

  it('follows the tilt of the card', () => {
    const tilted = { ...flat, slope: 0.1 };
    expect(findLanding([tilted], 100, 185, 195)).toBeCloseTo(190);
    expect(findLanding([tilted], 300, 205, 215)).toBeCloseTo(210);
  });
});

describe('measureLedges', () => {
  it('returns only marked cards that are on screen', () => {
    document.body.innerHTML = `
      <div data-snow-ledge="2" data-top="50"></div>
      <div data-snow-ledge="0" data-top="-40"></div>
      <div data-snow-ledge="0" data-top="900"></div>
      <div data-top="60"></div>`;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        const top = Number((this as HTMLElement).dataset.top);
        return new DOMRect(10, top, 300, 10);
      },
    );
    const ledges = measureLedges(800);
    expect(ledges).toHaveLength(1);
    expect(ledges[0]).toMatchObject({ left: 10, right: 310, y: 55 });
    expect(ledges[0].slope).toBeCloseTo(Math.tan((2 * Math.PI) / 180));
  });
});
