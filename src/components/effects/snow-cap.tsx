import { useId, useMemo } from 'react';

import { type EffectId } from './effects';
import { SNOW_CAP_EDGE, SNOW_CAP_HEIGHT, snowCapPath } from './snow-cap-path';
import { usePrefersReducedMotion } from './use-prefers-reduced-motion';
import { useResolvedEffect } from './use-resolved-effect';

/** How the snow melts under the effect that replaced it; see `.mt-snow-cap`. */
function getMelt(effect: EffectId | null): 'off' | 'sun' | 'slow' {
  if (effect === null) return 'off';
  return effect === 'sun' ? 'sun' : 'slow';
}

interface SnowCapProps {
  /** Same seed, same snow shape. */
  seed: number;
  /** Rotation of the card, degrees; tells the falling flakes where to land. */
  tilt: number;
}

/**
 * Snow that piles up on the top edge of a card while the snow effect is on, and
 * melts when another effect is chosen. Must be a child of the (rotated) card.
 */
export function SnowCap({ seed, tilt }: SnowCapProps) {
  const effect = useResolvedEffect();
  const reducedMotion = usePrefersReducedMotion();
  const snowing = effect === 'snow' && !reducedMotion;
  const gradientId = useId();
  const path = useMemo(() => snowCapPath(seed), [seed]);

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 z-2 h-0"
      aria-hidden="true"
      data-snow-ledge={snowing ? tilt : undefined}
    >
      <svg
        className="mt-snow-cap"
        data-snowing={snowing}
        data-melt={getMelt(effect)}
        viewBox={`0 0 100 ${SNOW_CAP_HEIGHT}`}
        preserveAspectRatio="none"
        style={{
          top: -SNOW_CAP_EDGE,
          height: SNOW_CAP_HEIGHT,
          transformOrigin: `50% ${SNOW_CAP_EDGE}px`,
        }}
      >
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.35" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c3dcf3" />
        </linearGradient>
        <path d={path} className="mt-snow-cap-shade" />
        <path
          d={path}
          className="mt-snow-cap-snow"
          fill={`url(#${gradientId})`}
        />
      </svg>
    </div>
  );
}
