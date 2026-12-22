import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { palantirData, palantirFragment } from '../src/generated/palantir';
import { palantir, palantirColors } from '../src/palantir/edition';
import { PalantirMarble } from '../src/palantir';
import { createMotion, stepMotion, transformOf } from '../src/render/motion';
import { easedFrom, emotions, resolveState, sanitize, states } from '../src/state';

const tables = palantir.tables;
const host = {} as HTMLElement;

/** Runs a state for `seconds` at 30 fps; returns the uniforms it ends on. */
function run(state: string, { seconds = 2, level = 0, still = false, css = 320, side = 640, emotion }: { seconds?: number; level?: number; still?: boolean; css?: number; side?: number; emotion?: string } = {}) {
  const target = resolveState(state, undefined, emotion, tables);
  const m = createMotion(), eased = easedFrom(target, tables.keys), look = palantir.createLook(host);
  for (let i = 0; i < seconds * 30; i++) {
    stepMotion(m, eased, target, level, 1 / 30, still);
    look.step(m, eased.x, 1 / 30, still, target.rippleDirection === 'in');
  }
  return { m, x: eased.x, u: look.uniforms(m, eased.x, { css, side, k: 0, still, halo: 1 }, {}) as Record<string, number> & { uGaze: number[] } };
}

describe('the Palantir edition (packages/core/spec.md › Palantir)', () => {
  it('answers to the same states and emotions as the marble', () => {
    expect(Object.keys(palantirData.states).sort()).toEqual(Object.keys(states).sort());
    expect(Object.keys(palantirData.emotions).sort()).toEqual(Object.keys(emotions).sort());
  });
  it('keeps every preset value inside its range, with no unknown key', () => {
    for (const preset of [palantirData.base, ...Object.values(palantirData.states), ...Object.values(palantirData.emotions)]) {
      expect(sanitize(preset, tables)).toEqual(preset);
    }
  });
  it('feeds the shader every uniform it declares', () => {
    const declared = [...palantirFragment.matchAll(/uniform\s+(?:\w+\s+)*?(?:float|vec3|sampler3D)\s+([^;]+);/g)].flatMap(m => m[1]!.split(',').map(s => s.trim()));
    const given = [...Object.keys(run('idle').u), 'uNoise', 'uBase', 'uColor1', 'uColor2', 'uColor3'];
    expect(declared.length).toBeGreaterThan(20);
    expect(declared.filter(name => !given.includes(name))).toEqual([]);
  });
  it('sleeps dark, burns when it thinks, opens its Eye to search and speak, and shuts it when muted', () => {
    expect(run('idle').u).toMatchObject({ uFire: 0, uEye: 0, uAura: 0 });
    expect(run('thinking').u.uFire).toBeGreaterThan(0.8);
    expect(run('listening').u.uEye).toBe(0);
    expect(run('searching').u.uEye).toBeGreaterThan(0.7);
    expect(run('speaking').u.uEye).toBe(1);
    expect(run('speaking', { emotion: 'muted' }).u.uEye).toBeCloseTo(0, 5);
  });
  it('burns harder with a voice, and the stone itself never swells', () => {
    const quiet = run('speaking'), loud = run('speaking', { level: 1 });
    expect(loud.u.uHeat).toBeGreaterThan(quiet.u.uHeat!);
    expect(loud.u.uFire).toBeGreaterThan(quiet.u.uFire!);
    expect(transformOf(loud.m, loud.x, 0, false, true)).toBe('');
    expect(transformOf(loud.m, loud.x, 0, false)).not.toBe('');
  });
  it('looks about while searching, and holds you while speaking', () => {
    const reach = (state: string) => Math.max(...Array.from({ length: 12 }, (_, i) => Math.hypot(...run(state, { seconds: 1 + i }).u.uGaze)));
    expect(reach('searching')).toBeGreaterThan(0.3);
    expect(reach('speaking')).toBeLessThan(0.15);
  });
  it('is still under reduced motion', () => {
    const a = run('searching', { seconds: 1, still: true, level: 1 }).u, b = run('searching', { seconds: 5, still: true, level: 1 }).u;
    expect(a).toEqual(b);
    expect(a.uGaze).toEqual([0, 0, 0]);
  });
  it('spends fewer samples on fewer pixels', () => {
    const steps = (css: number, side: number) => run('idle', { css, side }).u.uSteps;
    expect(steps(32, 64)).toBe(12);
    expect(steps(320, 640)).toBe(32);
    expect(steps(320, 320)).toBeLessThan(steps(320, 640)!);
  });
  it('takes its own parameters in your presets, clamped, and ignores the rest', () => {
    const r = resolveState('omen', { omen: { eye: 9, fire: 0.5, nonsense: 1 } as never }, undefined, tables) as unknown as Record<string, number>;
    expect(r.eye).toBe(1);
    expect(r.fire).toBe(0.5);
    expect('nonsense' in r).toBe(false);
  });
  it('server-renders a labelled picture of the stone', () => {
    const html = renderToString(createElement(PalantirMarble, { state: 'speaking', label: 'Palantir' }));
    expect(html).toContain('data-edition="palantir"');
    expect(html).toContain('Palantir, speaking');
    expect(html).toContain(palantirColors[2]);
  });
});
