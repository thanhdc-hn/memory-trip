import { createRng } from './engine/rng';

/** Size of the cap drawing; the card's top edge sits at `SNOW_CAP_EDGE`. */
export const SNOW_CAP_HEIGHT = 36;
export const SNOW_CAP_EDGE = 22;

/** Points per side; every other one is a mound (top) or a drip (bottom). */
const BUMPS = 11;

type Point = readonly [x: number, y: number];

/** Closed curve through the midpoints of the outline, which rounds every corner. */
function smoothClosedPath(points: readonly Point[]): string {
  const mid = ([ax, ay]: Point, [bx, by]: Point) =>
    `${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2).toFixed(1)}`;
  const curves = points.map(([x, y], i) => {
    const next = points[(i + 1) % points.length];
    return `Q${x.toFixed(1)} ${y.toFixed(1)} ${mid([x, y], next)}`;
  });
  return `M${mid(points[points.length - 1], points[0])}${curves.join('')}Z`;
}

/** Snow outline in a 100-wide box: bumps above the edge, drips below it. */
export function snowCapPath(seed: number): string {
  const rng = createRng(seed);
  const row = (toY: (raised: boolean) => number): Point[] =>
    Array.from({ length: BUMPS }, (_, i) => [
      ((i + 0.25 + rng() * 0.5) / BUMPS) * 100,
      toY(i % 2 === 0),
    ]);

  const top = row((raised) => SNOW_CAP_EDGE - (raised ? 14 : 5) - rng() * 7);
  const drips = row(
    (raised) => SNOW_CAP_EDGE + (raised ? 6 : 0) + rng() * 6,
  ).reverse();
  return smoothClosedPath([
    [0, SNOW_CAP_EDGE - 5],
    ...top,
    [100, SNOW_CAP_EDGE - 5],
    [100, SNOW_CAP_EDGE + 2],
    ...drips,
    [0, SNOW_CAP_EDGE + 2],
  ]);
}
