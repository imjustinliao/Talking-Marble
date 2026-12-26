// The pager (F-130) on its own, without a browser: whatever a hand or a trackpad sends, one gesture is one scene at most.
import { expect, test } from '@playwright/test';
import { createPager } from '../apps/site/src/parts/pager';

type Turn = [at: number, delta: number]; // seconds, px
/** Plays wheel turns into a pager at 60 frames a second and tells which scenes it rested in, and for how long. */
function play(turns: Turn[], { count = 6, seconds = 0 } = {}) {
  const pager = createPager(count), rests: { scene: number; for: number }[] = [];
  const end = Math.max(seconds, (turns.at(-1)?.[0] ?? 0) + 3);
  let i = 0;
  for (let now = 0; now < end + 1; now += 1 / 60) {
    pager.step(1 / 60);
    while (i < turns.length && turns[i]![0] + 1 <= now) pager.wheel(turns[i++]![1]);
    const { from, to } = pager.place();
    if (from !== to) continue;
    if (rests.at(-1)?.scene !== from) rests.push({ scene: from, for: 0 });
    rests.at(-1)!.for += 1 / 60;
  }
  return { scenes: rests.map(r => r.scene), rests, pager };
}
/** A flick as a Mac really sends it: it swells while the fingers move, then dies away for a second or two, unevenly. */
function flick(peak: number, { at = 0, fingers = 0.18, decay = 0.32, seed = 1, way = 1 } = {}): Turn[] {
  let s = seed * 7919 + 13;
  const noise = () => ((s = (s * 48271) % 2147483647) / 2147483647) - 0.5, out: Turn[] = [];
  for (let t = 0; t < 4; t += 0.008 + (noise() + 0.5) * 0.016) {
    const size = t < fingers ? peak * Math.sin((t / fingers) * Math.PI * 0.5) : peak * Math.exp(-(t - fingers) / decay);
    const d = Math.round(size * (1 + noise() * 0.7));
    if (t > fingers && size < 0.6) break;
    if (d) out.push([at + t, way * d]);
  }
  return out;
}

test('any flick, soft or wild, short or long, even or ragged, is exactly one scene', () => {
  for (const peak of [6, 20, 60, 150, 400, 900])
    for (const fingers of [0.06, 0.2, 0.5])
      for (const decay of [0.2, 0.325, 0.5, 0.7])
        for (let seed = 1; seed <= 12; seed++) {
          expect(play(flick(peak, { fingers, decay, seed })).scenes, `peak ${peak}, fingers ${fingers}, decay ${decay}, seed ${seed}`).toEqual([0, 1]);
        }
});

test('flick after flick, as fast as a hand can: never past a scene, and each one stays long enough to see', () => {
  for (const every of [0.12, 0.2, 0.35, 0.6, 1]) for (let seed = 1; seed <= 6; seed++) {
    const turns = Array.from({ length: Math.ceil(16 / every) }, (_, i) => flick(300, { at: i * every, fingers: 0.08, seed: seed * 31 + i }).filter(([t]) => t < (i + 1) * every)).flat();
    const { scenes, rests } = play(turns);
    expect(scenes, `every ${every}`).toEqual([...scenes.keys()]); // 0, 1, 2 … with none missing
    for (const r of rests.slice(1)) expect(r.for, `every ${every}, scene ${r.scene}`).toBeGreaterThan(0.55);
  }
});

test('a mouse wheel: one notch is one scene; one that never stops goes on, a scene at a time', () => {
  expect(play([[0, 100]]).scenes).toEqual([0, 1]);
  expect(play([[0, 100], [2.2, 100], [4.4, -100]]).scenes).toEqual([0, 1, 2, 1]);
  for (const every of [0.03, 0.06, 0.09, 0.12, 0.2]) {
    const spun = play(Array.from({ length: Math.ceil(14 / every) }, (_, i) => [i * every, 120] as Turn));
    expect(spun.scenes, `a notch every ${every}`).toEqual([0, 1, 2, 3, 4, 5]);
    for (const r of spun.rests.slice(1)) expect(r.for, `a notch every ${every}`).toBeGreaterThan(0.55);
  }
});

test('a second flick, once the scene has been seen, is heard at once, even over the tail of the first', () => {
  const first = flick(500, { decay: 0.5 }), again = 2.3;
  expect(play([...first.filter(([t]) => t < again), ...flick(500, { at: again + 0.05, seed: 5 })]).scenes).toEqual([0, 1, 2]);
});

test('a finger: the page follows it, a short pull goes back, a real one goes on, and never by more than one', () => {
  const run = (pulls: number[], speed: number) => { const p = createPager(6); p.grab(); for (const s of pulls) { p.step(1 / 60); p.drag(s); } const held = p.place(); p.release(speed); for (let i = 0; i < 120; i++) p.step(1 / 60); return { held, scene: p.scene }; };
  expect(run([0.05, 0.1], 0)).toEqual({ held: { from: 0, to: 1, t: 0.1 }, scene: 0 });
  expect(run([0.05, 0.1], 1.5).scene).toBe(1);
  expect(run([0.2, 0.4], 0).scene).toBe(1);
  expect(run([1, 3, 9], 30).scene).toBe(1);
  expect(run([0.2, 0.4], -2).scene, 'flicked back').toBe(0);
  expect(run([-0.5], -3).scene, 'nothing before the first').toBe(0);
});

test('a finger can catch the page on its way: forward or back from there, and on to the next only if it was as good as there', () => {
  const caught = (when: number, pull: number, speed: number) => {
    const p = createPager(6);
    p.grab(); p.drag(0.5); p.release(0);
    let n = 0;
    while (p.moving && p.place().t < when && n++ < 200) p.step(1 / 60);
    const before = p.place().t;
    expect(p.grab()).toBe(true);
    p.drag(Math.sign(pull) * 0.001);
    expect(Math.abs(p.place().t - before), 'it does not jump when caught').toBeLessThan(0.01);
    for (let s = 0; Math.abs(s) < Math.abs(pull); s += pull / 20) p.drag(s);
    p.release(speed);
    for (let i = 0; i < 120; i++) p.step(1 / 60);
    return p.scene;
  };
  expect(caught(0.6, 0.3, 1)).toBe(1);
  expect(caught(0.6, 5, 9), 'however hard').toBe(1);
  expect(caught(0.6, -0.5, -1)).toBe(0);
  expect(caught(0.93, 0.8, 1)).toBe(2);
  expect(caught(0.93, 9, 20), 'and never two').toBe(2);
});

test('the way is smooth: no jump, no turning back, starting and stopping softly', () => {
  const p = createPager(6), track: number[] = [];
  p.go(1);
  while (p.moving) { p.step(1 / 60); track.push(p.moving ? p.place().t : 1); }
  const steps = track.map((t, i) => t - (track[i - 1] ?? 0));
  expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...steps)).toBeLessThan(0.03);
  expect(steps[0]).toBeLessThan(0.001);
  expect(steps.at(-1)).toBeLessThan(0.001);
});

/** A computer that stutters: frames come late, and the turns that waited for one are told as one, as browsers do. */
function stutter(turns: Turn[], frame: (n: number) => number) {
  const pager = createPager(6); pager.step(1);
  let i = 0, n = 0;
  for (let now = 0; now < 8;) {
    const took = frame(n++); now += took;
    let sum = 0; while (i < turns.length && turns[i]![0] <= now) sum += turns[i++]![1];
    if (sum) pager.wheel(sum, now);
    pager.step(Math.min(0.1, took)); // tick.ts lets a late frame count for no more
  }
  return pager.scene;
}

test('a flick whose tail stutters is still one flick: a hole in it, or many turns told as one', () => {
  for (const decay of [0.3, 0.5]) for (let seed = 1; seed <= 40; seed++) for (const peak of [20, 250, 700]) {
    const turns = flick(peak, { decay, seed }), hole = 1.9 + seed / 100, what = `peak ${peak}, decay ${decay}, seed ${seed}`;
    expect(stutter(turns.filter(([t]) => t < hole || t > hole + 0.2), () => 1 / 60), `a hole, ${what}`).toBe(1);
    expect(stutter(turns, n => ((n * 7 + seed) % 11 < 2 ? 0.25 : 1 / 60)), `late frames, ${what}`).toBe(1);
  }
});

test('a second flick after a finger has stopped the first is heard, however short the pause', () => {
  for (const pause of [0.05, 0.15, 0.3, 0.6]) for (const peak of [60, 250]) for (let seed = 1; seed <= 12; seed++) {
    const again = 2.2, turns = [...flick(250, { decay: 0.5, seed }).filter(([t]) => t < again - pause), ...flick(peak, { at: again, decay: 0.5, seed: seed + 50 })];
    expect(stutter(turns, () => 1 / 60), `pause ${pause}, peak ${peak}, seed ${seed}`).toBe(2);
  }
});
