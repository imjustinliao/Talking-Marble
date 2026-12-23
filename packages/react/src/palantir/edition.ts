import { resolvePalette, type OrbColors } from '../colors';
import type { Edition, EditionLook } from '../edition';
import { palantirData, palantirFragment } from '../generated/palantir';
import { NUMERIC, baseParams, paramRanges, type OrbParams, type OrbPreset } from '../state';

/** The Palantir's own parameters, in packages/core/spec.md › Palantir order; it reads the shared ones beside them. */
export const PALANTIR_KEYS = ['haze', 'heart', 'fire', 'heat', 'swirl', 'eye', 'pupil', 'ragged', 'bolt', 'rove'] as const;
export type PalantirKey = (typeof PALANTIR_KEYS)[number];
/** A preset for the Palantir: any of the marble's parameters, and the stone's own. */
export type PalantirPreset = OrbPreset & Partial<Record<PalantirKey, number>>;

const ranges: Record<string, readonly [number, number]> = {
  ...paramRanges,
  haze: [0, 1], heart: [0, 1], fire: [0, 1], heat: [0, 2.5], swirl: [0, 2], eye: [0, 1], pupil: [0.2, 1.6], ragged: [0, 1],
  bolt: [0, 1], rove: [0, 1],
};

/** The stone's fire: crystal, embers, flame, white heat. */
export const palantirColors: OrbColors = resolvePalette(palantirData.colors);

// One pointer listener for every watching stone; its position is read when a frame needs it.
let pointer: { x: number; y: number } | null = null;
let watchers = 0;
const onPointer = (e: PointerEvent) => { pointer = { x: e.clientX, y: e.clientY }; };
const onLeave = () => { pointer = null; };
function watchPointer(on: boolean) {
  watchers += on ? 1 : -1;
  if (on && watchers === 1) {
    addEventListener('pointermove', onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
  } else if (!on && watchers === 0) {
    removeEventListener('pointermove', onPointer);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    pointer = null;
  }
}

function createLook(host: HTMLElement): EditionLook {
  let time = 3, turn = 0, stream = 0, watch = false;
  // Where the Eye looks (x right, y up), its speed, where it is going, and when it next moves.
  let gx = 0, gy = 0, vx = 0, vy = 0, tx = 0, ty = 0, wait = 0, glance = 0;
  const gaze: [number, number, number] = [0, 0, 0];
  let seen = pointer, atX = 0, atY = 0;
  return {
    step(m, x, dt, still, inward) {
      if (still) { gx = gy = vx = vy = 0; return; }
      const L = m.level;
      time += dt * x.speed! * (1 + 0.8 * L);
      turn += dt * (0.12 + 0.55 * x.spin!) * (1 + 0.6 * L);
      stream += dt * (0.25 + 0.55 * x.speed!) * (1 + 2.2 * L) * (inward ? -1 : 1);
      // It looks as an eye does: still, then a quick glance somewhere else, never a slow pan.
      wait -= dt;
      if (wait <= 0) {
        glance++;
        const a = glance * 2.39996, r = 0.35 + 0.65 * Math.abs(Math.sin(glance * 12.9898));
        const far = 0.62 * x.rove! + 0.035;
        tx = Math.cos(a) * r * far * 1.15;
        ty = Math.sin(a) * r * far * 0.6;
        wait = 0.55 + 1.1 * Math.abs(Math.sin(glance * 78.233));
      }
      let goX = tx, goY = ty;
      if (watch && pointer) {
        // Measured only when the pointer has moved, so a still page is never laid out for it.
        if (pointer !== seen) {
          seen = pointer;
          const b = host.getBoundingClientRect();
          const dx = pointer.x - (b.left + b.width / 2), dy = pointer.y - (b.top + b.height / 2);
          const reach = Math.hypot(dx, dy) + Math.max(b.width, 1) * 0.9;
          atX = (0.62 * dx) / reach; atY = (-0.5 * dy) / reach;
        }
        goX = atX + tx * 0.25; goY = atY + ty * 0.25;
      }
      const w = 17;
      const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
      for (let i = 0; i < n; i++) {
        vx += (w * w * (goX - gx) - 2 * w * vx) * h; gx += vx * h;
        vy += (w * w * (goY - gy) - 2 * w * vy) * h; gy += vy * h;
      }
    },
    uniforms(m, x, { css, side, k, still, halo }, out) {
      const L = still ? 0 : m.level;
      const frame = frameOf(css);
      gaze[0] = gx; gaze[1] = gy;
      out.uFrame = frame;
      // Fewer pixels need fewer samples: a 40 px stone, or one drawn smaller under load, costs a third of a large one.
      out.uSteps = Math.round(Math.min(28, Math.max(12, side / frame / 14)));
      out.uTime = time;
      out.uTurn = turn;
      out.uStream = stream;
      out.uLevel = L;
      out.uHaze = x.haze!;
      out.uHeart = Math.min(1.5, x.heart! * (1 + 1.1 * m.pulse) * (1 + 0.7 * L));
      out.uFire = Math.min(1, x.fire! * (1 + 0.25 * L));
      out.uHeat = x.heat! + 0.6 * L * x.reactivity!;
      out.uSwirl = x.swirl!;
      // An Eye barely open is shut: an emotion that closes it (muted) leaves no sliver behind.
      out.uEye = Math.max(0, (x.eye! - 0.35) / 0.65);
      out.uPupil = x.pupil! * (1 - 0.25 * m.pulse);
      out.uRagged = x.ragged! * (1 - 0.6 * k);
      out.uBolt = x.bolt! * (1 - k);
      out.uAura = x.halo! * halo * (1 + 0.7 * m.pulse);
      out.uGlass = 1;
      out.uBrightness = x.brightness! * (1 + 0.15 * m.pulse);
      out.uFine = 1 - 0.7 * k;
      out.uGaze = gaze;
      return out;
    },
    setWatch(next) {
      if (next === watch) return;
      watch = next;
      watchPointer(next);
    },
    dispose() { if (watch) { watch = false; watchPointer(false); } },
  };
}

/** Room for the light outside the glass: none at 48 px and under (the stone fills its box), 1.28 radii from 120 px. */
const frameOf = (css: number) => 1.015 + 0.265 * Math.min(1, Math.max(0, (css - 48) / 72));

/** The Palantir: Talking Marble's special edition. */
export const palantir: Edition = {
  name: 'palantir',
  fragment: palantirFragment,
  colors: palantirColors,
  tables: {
    keys: [...NUMERIC, ...PALANTIR_KEYS],
    ranges,
    base: { ...baseParams, ...palantirData.base } as OrbParams,
    states: palantirData.states as unknown as Record<string, OrbPreset>,
    emotions: palantirData.emotions as unknown as Record<string, OrbPreset>,
  },
  frame: frameOf,
  createLook,
  // Black crystal with its fire, or its ember, in the middle; the slit when the Eye is open.
  fallback([ground, ember, flame, white], preset) {
    const p = preset as PalantirPreset;
    const lit = Math.min(1, (p.fire ?? 0) + (p.eye ?? 0) * 0.6);
    const layers = ['radial-gradient(ellipse 34% 16% at 30% 20%, #cfe0ff38 0%, transparent 100%)'];
    if ((p.eye ?? 0) > 0.4) layers.push(`radial-gradient(ellipse 7% 30% at 50% 50%, ${ground} 0 92%, ${white} 100%, transparent 104%)`);
    if (lit > 0.05) layers.push(`radial-gradient(circle at 50% 50%, ${flame} 0%, ${ember} ${Math.round(20 + 24 * lit)}%, transparent ${Math.round(40 + 28 * lit)}%)`);
    layers.push(`radial-gradient(circle at 50% 50%, transparent 55%, #2a344a99 100%)`, ground);
    return layers.join(',');
  },
};
