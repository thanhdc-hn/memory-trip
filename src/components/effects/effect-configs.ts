import { type EffectId } from './effects';
import { type ParticleEffectConfig } from './engine/particle-system';

/**
 * How a particle is painted. The renderer is generic; per-effect visuals live
 * here as data so adding an effect stays a data-only change.
 * - `circle` : filled dots (snow).
 * - `line`   : thin streaks (rain).
 * - `glyph`  : a cached emoji sprite (leaves, blossom, …). `upright` skips the
 *              rotation, for glyphs that look wrong when tilted.
 * - `meteor` : a glowing star with a fading tail along its flight path.
 */
export type RenderSpec =
  | { kind: 'circle'; colors: readonly string[] }
  | { kind: 'line'; colors: readonly string[]; length: number; width: number }
  | { kind: 'glyph'; glyphs: readonly string[]; upright?: boolean }
  | { kind: 'meteor'; colors: readonly string[]; tail: number };

const METEOR_TAIL = 190;

export interface ParticleEffectSpec {
  config: ParticleEffectConfig;
  render: RenderSpec;
}

/**
 * Particle effects, keyed by effect id. Phase 1 ships Snow, Rain and Leaves.
 * CSS effects (sun, and fog in Phase 2) are not in this map — the layer routes
 * those through CSS_EFFECT_CLASSES instead.
 */
export const PARTICLE_CONFIGS: Partial<Record<EffectId, ParticleEffectSpec>> = {
  snow: {
    config: {
      density: 6,
      maxCount: 90,
      speed: [30, 70],
      size: [4, 10],
      drift: [-10, 10],
      sway: { amplitude: [8, 26], frequency: [0.5, 1.3] },
      spin: [0, 0],
      opacity: [0.4, 0.9],
      settle: { chance: 0.5, melt: 1.5 },
    },
    render: { kind: 'circle', colors: ['#ffffff', '#cfe3f7'] },
  },
  rain: {
    config: {
      density: 14,
      maxCount: 150,
      speed: [340, 560],
      size: [12, 20],
      drift: [-44, -12], // slight wind-driven slant to the left
      sway: { amplitude: [0, 0], frequency: [0, 0] }, // rain falls straight
      spin: [0, 0],
      opacity: [0.18, 0.42],
    },
    render: {
      kind: 'line',
      colors: ['#9cc2dd', '#7aa9cf'],
      length: 16,
      width: 1.4,
    },
  },
  leaves: {
    config: {
      density: 2.4,
      maxCount: 40,
      speed: [40, 95],
      size: [16, 30],
      drift: [-34, 34],
      sway: { amplitude: [22, 64], frequency: [0.4, 1.1] },
      spin: [-70, 70], // tumbling
      opacity: [0.75, 1],
    },
    render: { kind: 'glyph', glyphs: ['🍂', '🍁'] },
  },
  blossom: {
    config: {
      density: 2.2,
      maxCount: 35,
      speed: [35, 80],
      size: [14, 24],
      drift: [-20, 30],
      sway: { amplitude: [15, 45], frequency: [0.3, 0.9] },
      spin: [-40, 100],
      opacity: [0.7, 0.95],
    },
    render: { kind: 'glyph', glyphs: ['🌸'] },
  },
  meteor: {
    config: {
      density: 1.2,
      maxCount: 7, // a few at a time, or it reads as rain
      speed: [230, 340],
      size: [14, 24],
      drift: [-460, -340], // shallow diagonal, top-right → bottom-left
      sway: { amplitude: [0, 0], frequency: [0, 0] }, // meteors travel straight
      spin: [-160, -60],
      opacity: [0.75, 1],
      streak: { delay: [0, 5], tail: METEOR_TAIL },
    },
    render: {
      kind: 'meteor',
      // Saturated enough to show on both light and dark moods.
      colors: ['#fbbf24', '#fbbf24', '#60a5fa', '#c084fc'],
      tail: METEOR_TAIL,
    },
  },
  'spring-leaves': {
    config: {
      density: 2.0,
      maxCount: 35,
      speed: [35, 85],
      size: [16, 28],
      drift: [-30, 30],
      sway: { amplitude: [20, 60], frequency: [0.4, 1.0] },
      spin: [-60, 60],
      opacity: [0.7, 0.95],
    },
    render: { kind: 'glyph', glyphs: ['🍃', '🌿'] },
  },
  travel: {
    config: {
      density: 1.8,
      maxCount: 28,
      speed: [30, 65],
      size: [20, 32],
      drift: [-18, 18],
      sway: { amplitude: [15, 40], frequency: [0.3, 0.8] },
      spin: [-35, 35],
      opacity: [0.65, 0.9],
    },
    render: { kind: 'glyph', glyphs: ['✈️', '📸', '🧳', '🗺️', '🎒', '🧭'] },
  },
  lanterns: {
    config: {
      density: 1.8,
      maxCount: 26,
      speed: [-48, -20], // negative speed rises from the bottom edge
      size: [22, 42],
      drift: [-8, 8],
      sway: { amplitude: [10, 30], frequency: [0.2, 0.6] },
      spin: [0, 0],
      opacity: [0.6, 0.9],
    },
    render: { kind: 'glyph', glyphs: ['🏮'], upright: true },
  },
  cats: {
    config: {
      density: 2.5,
      maxCount: 40,
      speed: [50, 100],
      size: [24, 38],
      drift: [-20, 20],
      sway: { amplitude: [15, 40], frequency: [0.3, 0.8] },
      spin: [-80, 80],
      opacity: [0.8, 1],
    },
    render: { kind: 'glyph', glyphs: ['🐱', '😸', '😹', '😼', '😻'] },
  },
  spooky: {
    config: {
      density: 1.5,
      maxCount: 25,
      speed: [20, 50],
      size: [30, 50],
      drift: [-40, 40],
      sway: { amplitude: [30, 80], frequency: [0.2, 0.6] },
      spin: [0, 0],
      opacity: [0.1, 0.4],
    },
    render: { kind: 'glyph', glyphs: ['👻', '💀', '🎃', '🦇', '⚰️'] },
  },
};

/**
 * CSS (non-particle) effects, keyed by effect id → the class applied to the
 * ambient layer div. The matching styles live in `style.css`. Adding a CSS
 * effect = one entry here + one `style.css` block (+ registry entry + i18n).
 */
export const CSS_EFFECT_CLASSES: Partial<Record<EffectId, string>> = {
  sun: 'mt-effect-sun',
};
