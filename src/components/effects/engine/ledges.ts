/** Top edge of a card, in screen space. */
export interface Ledge {
  left: number;
  right: number;
  /** Height at the middle of the edge. */
  y: number;
  /** Vertical change per horizontal px (the card may be rotated). */
  slope: number;
}

/** Where a particle falling from `fromY` to `toY` lands, or `null` if it doesn't. */
export function findLanding(
  ledges: readonly Ledge[],
  x: number,
  fromY: number,
  toY: number,
): number | null {
  for (const { left, right, y, slope } of ledges) {
    if (x < left || x > right) continue;
    const edge = y + (x - (left + right) / 2) * slope;
    if (fromY <= edge && toY >= edge) return edge;
  }
  return null;
}

/** Measure the on-screen cards marked with `data-snow-ledge="<tilt in degrees>"`. */
export function measureLedges(viewportHeight: number): Ledge[] {
  const ledges: Ledge[] = [];
  for (const el of document.querySelectorAll<HTMLElement>(
    '[data-snow-ledge]',
  )) {
    const { left, right, top, bottom } = el.getBoundingClientRect();
    if (bottom < 0 || top > viewportHeight) continue;
    const tilt = Number(el.dataset.snowLedge) || 0;
    ledges.push({
      left,
      right,
      y: (top + bottom) / 2,
      slope: Math.tan((tilt * Math.PI) / 180),
    });
  }
  return ledges;
}
