import { useEffect, useRef } from 'react';

import { type ParticleEffectSpec } from './effect-configs';
import { type Ledge, measureLedges } from './engine/ledges';
import {
  type Particle,
  type ParticleSystem,
  createParticleSystem,
  renderX,
  resizeParticleSystem,
  stepParticleSystem,
} from './engine/particle-system';
import { createRng } from './engine/rng';
import { getEmojiSprite } from './engine/sprite-cache';

/** Largest delta we integrate in one frame (caps catch-up after a pause). */
const MAX_FRAME_DT = 0.05;
/** Cap DPR so high-density-display phones don't pay for huge canvases. */
const MAX_DPR = 2;
/** How often the cards that snow lands on are measured again, ms. */
const LEDGE_REFRESH = 500;

function pickFrom<T>(items: readonly T[], variant: number): T {
  return items[Math.min(items.length - 1, Math.floor(variant * items.length))];
}

function drawMeteor(
  ctx: CanvasRenderingContext2D,
  p: Particle,
  color: string,
  tail: number,
): void {
  const radius = p.size / 2;

  ctx.save();
  ctx.rotate(Math.atan2(p.vy, p.driftX));
  const trail = ctx.createLinearGradient(0, 0, -tail, 0);
  trail.addColorStop(0, `${color}cc`);
  trail.addColorStop(1, `${color}00`);
  ctx.fillStyle = trail;
  ctx.beginPath();
  ctx.moveTo(0, -radius * 0.45);
  ctx.lineTo(-tail, 0);
  ctx.lineTo(0, radius * 0.45);
  ctx.fill();
  ctx.restore();

  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
  glow.addColorStop(0, `${color}80`);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(-p.size, -p.size, p.size * 2, p.size * 2);

  // Five-pointed star; the round stroke softens its tips.
  ctx.rotate((p.rotation * Math.PI) / 180);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radius * 0.5 : radius;
    const angle = (i * Math.PI) / 5;
    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  ctx.lineWidth = radius * 0.3;
  ctx.fill();
  ctx.stroke();
}

function drawParticle(
  ctx: CanvasRenderingContext2D,
  p: Particle,
  { config, render }: ParticleEffectSpec,
  dpr: number,
): void {
  ctx.save();
  ctx.globalAlpha =
    config.settle && p.melting > 0
      ? (p.opacity * p.melting) / config.settle.melt
      : p.opacity;
  ctx.translate(renderX(p), p.y);

  switch (render.kind) {
    case 'circle': {
      ctx.fillStyle = pickFrom(render.colors, p.variant);
      ctx.beginPath();
      ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'line': {
      ctx.strokeStyle = pickFrom(render.colors, p.variant);
      ctx.lineWidth = render.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      // Slant the streak slightly with the horizontal drift.
      ctx.lineTo(p.driftX * 0.06, render.length);
      ctx.stroke();
      break;
    }
    case 'glyph': {
      if (!render.upright) ctx.rotate((p.rotation * Math.PI) / 180);
      const sprite = getEmojiSprite(
        pickFrom(render.glyphs, p.variant),
        p.size,
        dpr,
      );
      ctx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
      break;
    }
    case 'meteor': {
      drawMeteor(ctx, p, pickFrom(render.colors, p.variant), render.tail);
      break;
    }
  }

  ctx.restore();
}

/**
 * Renders a particle effect on a full-size `<canvas>`.
 *
 * Owns the runtime concerns the pure engine deliberately avoids: a rAF loop with
 * a clamped delta, DPR-aware sizing, `ResizeObserver` re-fitting, and pausing
 * while the tab is hidden (battery). Reduced-motion gating lives in the parent
 * layer, which simply doesn't mount this when motion is reduced.
 */
export function ParticleCanvas({ spec }: { spec: ParticleEffectSpec }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return; // unsupported / jsdom — nothing to animate

    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    let system: ParticleSystem | null = null;
    let raf = 0;
    let lastTime = 0;
    let running = false;
    let ledges: Ledge[] = [];
    let ledgesDue = 0;
    let scrollY = window.scrollY;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bounds = { width, height };
      system = system
        ? resizeParticleSystem(system, bounds)
        : createParticleSystem(spec.config, bounds, createRng(Date.now()));
    };

    const updateLedges = (time: number, particles: Particle[]) => {
      const scrolled = window.scrollY - scrollY;
      if (scrolled !== 0) {
        // Landed flakes follow their card; nothing new lands while scrolling.
        scrollY += scrolled;
        for (const p of particles) if (p.melting > 0) p.y -= scrolled;
        ledges = [];
        ledgesDue = time + LEDGE_REFRESH / 2;
      } else if (time >= ledgesDue) {
        ledges = measureLedges(window.innerHeight);
        ledgesDue = time + LEDGE_REFRESH;
      }
    };

    const frame = (time: number) => {
      if (!running || !system) return;
      const dt = lastTime
        ? Math.min((time - lastTime) / 1000, MAX_FRAME_DT)
        : 0;
      lastTime = time;
      if (spec.config.settle) updateLedges(time, system.particles);
      stepParticleSystem(system, dt, ledges);
      ctx.clearRect(0, 0, system.bounds.width, system.bounds.height);
      for (const particle of system.particles) {
        drawParticle(ctx, particle, spec, dpr);
      }
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (running) return;
      running = true;
      lastTime = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') start();
      else stop();
    };

    resize();
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(resize);
      observer.observe(canvas);
    }
    document.addEventListener('visibilitychange', onVisibility);
    if (document.visibilityState !== 'hidden') start();

    return () => {
      stop();
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [spec]);

  return (
    <canvas ref={canvasRef} className="h-full w-full" aria-hidden="true" />
  );
}
