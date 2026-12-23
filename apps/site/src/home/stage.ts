// Everything that moves on the home page, worked out each frame from one place in one list of scenes (pager.ts). A move is
// one gesture long: the words melt, the marble travels to where the next scene has room for it (`data-slot`, so the
// layout itself says where), and if the next scene has another colour, that colour is poured over this one.
import type { PaletteName } from 'talking-marble';
import { calm, ease, onTick } from '../kit/tick';
import { deviceTier } from '../perf';
import { voiceLevel } from '../simulated';
import { createPieces, shown } from '../stone/pieces';
import { createRead, createStone, type Scene as Pose } from '../stone/stone';
import { NIGHT, toHex, worldOf, type World } from '../stone/worlds';
import { listen } from './gestures';
import { createPager } from './pager';
import { BUILT_INS, CHOOSE, colorsOf, CREATE, CUSTOMIZE, HOME, PALANTIR, SCENES, ui } from './scenes';

interface Spot { x: number; y: number; size: number; alpha: number }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const mixSpot = (a: Spot, b: Spot, t: number): Spot => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), size: lerp(a.size, b.size, t), alpha: lerp(a.alpha, b.alpha, t) });

/** Where on the pour each scene looks, and how close. */
const VIEW: [number, number, number][] = [[0, 0, 1], [0.85, 0.3, 0.86], [1.5, -0.25, 1.06], [2.35, 0.2, 0.94], [3.05, -0.2, 1.05], [3.9, 0.5, 0.9]];

export function createStage(root: HTMLElement, canvas: HTMLCanvasElement, first = HOME as number) {
  const stone = createStone(canvas, deviceTier() === 'low' ? 0.38 : 0.6), pieces = createPieces();
  document.documentElement.classList.toggle('plain', !stone);
  const pager = createPager(SCENES.length, first), unlisten = listen(pager, SCENES.length);
  const scenes = [...root.querySelectorAll<HTMLElement>('[data-scene]')];
  const inside = scenes.map(s => [...s.querySelectorAll<HTMLElement>('[data-in]')]);
  const slot = (name: string) => root.querySelector<HTMLElement>(`[data-slot="${name}"]`);
  const marbles = new Map<string, HTMLElement>([...root.querySelectorAll<HTMLElement>('[data-marble]')].map(el => [el.dataset.marble!, el]));
  const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

  const at = (name: string, alpha = 1): Spot => {
    const r = slot(name)?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, size: Math.min(r.width, r.height), alpha } : { x: innerWidth / 2, y: innerHeight / 2, size: 200, alpha: 0 };
  };
  // Changing marble on Customize: the old one rolls out one side as the new one rolls in from the other.
  let roll = { from: null as PaletteName | null, way: 1, t: 1 };
  // Seen in a marble, a chat or a call: how far each has come up.
  const seen: Record<string, number> = { marble: 1, chat: 0, call: 0 };
  function big(): Spot { let s = at('marble'); for (const k of ['chat', 'call']) if (seen[k]! > 0.001) s = mixSpot(s, at(k), smooth(seen[k]!)); return s; }

  /** Where a marble is, in a scene. One that has no part in it waits, unseen, where its entrance should start. */
  function where(id: string, scene: number): Spot {
    const { lead } = ui.get(), i = BUILT_INS.indexOf(id as PaletteName);
    if (id === 'palantir') { const s = at('palantir'); return scene === PALANTIR ? s : { ...s, y: s.y + innerHeight * 0.5, size: s.size * 0.7, alpha: 0 }; }
    if (id === 'mine') {
      if (scene === CREATE) return at('mine');
      if (scene === CREATE + 1) return at('guide');
      if (scene === PALANTIR) { const s = at('guide'); return { ...at('palantir'), size: s.size * 0.25, alpha: 0 }; }
      return { ...big(), alpha: 0 };
    }
    if (scene === HOME) return id === lead ? at('home') : { ...at('home'), size: at('home').size * 0.35, alpha: 0 };
    if (scene === CHOOSE) return at(`pick-${i}`);
    if (id !== lead && id !== roll.from) { const s = at(`pick-${i}`); return { x: s.x, y: s.y + innerHeight * 0.35, size: s.size * 0.6, alpha: 0 }; }
    if (scene !== CUSTOMIZE) return id === lead ? { ...at('mine'), alpha: 0 } : { ...big(), alpha: 0 };
    const s = big(); if (roll.t >= 1) return id === lead ? s : { ...s, alpha: 0 };
    const k = calm() ? 1 : 1 - (1 - roll.t) ** 3, span = innerWidth * 0.62 + s.size;
    return id === lead ? { ...s, x: s.x + (1 - k) * span * roll.way } : { ...s, x: s.x - k * span * roll.way, alpha: k > 0.98 ? 0 : 1 };
  }

  // Every marble shares one drawing surface, which is rebuilt whenever its size changes, and that is slow. So all that are
  // seen are drawn at one size, the largest any of them needs on this move, and then scaled: nothing is redrawn on the way.
  // One far smaller than that is only fading in or out beside a big one: it holds its picture until the move is over.
  const NEAR = 1.35, width = new Map<string, number>(), size = new Map<string, number>(); let drawn = 0;
  interface Put { id: string; el: HTMLElement; spot: Spot; most: number }
  function putAll(all: Put[]) {
    const seenNow = all.filter(({ el, spot }) => {
      const on = spot.alpha > 0.004; if ((el.style.display !== 'none') !== on) el.style.display = on ? '' : 'none';
      return on;
    });
    const need = Math.max(24, ...seenNow.map(p => p.most)); if (need > drawn + 1 || drawn > need * NEAR) drawn = Math.round(need);
    let hold = '';
    for (const { id, el, spot, most } of seenNow) {
      const small = most * NEAR < drawn; if (small) hold += `${id} `;
      const w = small ? width.get(id) ?? Math.max(24, Math.round(most)) : drawn;
      if (width.get(id) !== w) { width.set(id, w); el.style.width = `${w}px`; }
      el.style.transform = `translate(${spot.x - w / 2}px, ${spot.y - w / 2}px) scale(${spot.size / w})`; el.style.opacity = spot.alpha > 0.996 ? '' : spot.alpha.toFixed(3);
      size.set(id, spot.size);
    }
    if (ui.get().hold !== hold) ui.set({ hold });
  }

  // The colour of the page: what it is, what is being poured over it, and what is waiting to be.
  const made = new Map<string, World>();
  const worldFor = (colors: readonly string[]) => { const k = colors.join(); let w = made.get(k); if (!w) { if (made.size > 40) made.clear(); made.set(k, w = worldOf(colors)); } return w; };
  const wanted = () => { const s = ui.get(); return pager.scene === PALANTIR ? NIGHT : pager.scene >= CREATE ? worldFor(s.mine) : worldFor(colorsOf(s.lead)); };
  let under = wanted(), over = under, pour = 1, from = { x: 0, y: 0, rise: 0 }, paintedScene = pager.scene;
  let time = 20, still = 0, since = 0, voiceClock = 0, dawn = 0, slow = 0, frames = 0;
  const voice = new Float32Array(32), pan: [number, number, number] = [...VIEW[first]!], read = createRead(), brand = root.querySelector('.brand');
  const lamp: [number, number, number, number] = [innerWidth / 2, innerHeight / 2, 100, 0.5];
  let place = pager.place();

  const move = (dt: number, now: number) => {
    const s = ui.get(), atOnce = calm();
    pager.step(dt, atOnce); place = pager.place();
    dawn = atOnce ? 1 : Math.min(1, dawn + dt / 1.5);
    if (pager.scene !== s.scene || pager.moving !== s.moving) ui.set({ scene: pager.scene, moving: pager.moving });
    const { from: a, to: b, t } = place, moving = a !== b;
    if (roll.t < 1) roll.t = Math.min(1, roll.t + dt / 1.05);
    for (const k of Object.keys(seen)) seen[k] = atOnce ? +(s.seen === k) : Math.min(1, Math.max(0, seen[k]! + (s.seen === k ? dt : -dt) / 0.6));

    // Words: out first, then in, so two scenes are never read at once; and never nothing, since the marble is always there.
    scenes.forEach((el, i) => {
      const on = i === a || (moving && i === b); shown.set(el, +on);
      if ((el.style.visibility !== 'hidden') !== on) el.style.visibility = on ? '' : 'hidden';
      const live = i === pager.scene; if (el.inert === live) el.inert = !live;
      if (!on && !el.dataset.was) return; el.dataset.was = on ? '1' : '';
      const way = b === a ? 1 : Math.sign(b - a);
      for (const piece of inside[i]!) {
        const n = +(piece.dataset.in || 0), late = Math.min(0.2, n * 0.045);
        const k = !moving ? 1 : i === a ? 1 - smooth((t - late * 0.4) / 0.42) : smooth((t - 0.46 - late) / (0.54 - late));
        const start = i === HOME && !moving ? smooth(dawn * 1.7 - n * 0.22) : 1, show = k * start, off = (1 - k) * 54 * (i === a ? -way : way) + (1 - start) * 26;
        const as = piece.dataset.seen ? seen[piece.dataset.seen]! : 1, whole = show * smooth(as * 1.6 - 0.6);
        shown.set(piece, whole);
        if (piece.dataset.glass === 'type') continue;
        piece.style.opacity = whole > 0.996 ? '' : whole.toFixed(3); piece.style.transform = off ? `translateY(${off.toFixed(1)}px)` : '';
        if (piece.dataset.seen) piece.style.visibility = whole < 0.01 ? 'hidden' : '';
      }
    });

    const flight = t, puts: Put[] = []; // the pager has eased it
    for (const [id, el] of marbles) {
      const one = where(id, a), two = moving ? where(id, b) : one, s2 = moving ? mixSpot(one, two, flight) : { ...one };
      if (moving) {
        s2.y -= Math.sin(Math.PI * flight) * Math.min(70, Math.abs(two.x - one.x) * 0.1);
        // Unseen on one side of the move: it comes up, or goes, over the middle of it.
        if (one.alpha !== two.alpha) s2.alpha = one.alpha < two.alpha ? smooth((t - 0.12) / 0.4) : 1 - smooth((t - 0.32) / 0.4);
      }
      if (a === HOME && !moving && dawn < 1) { const d = Math.min(1, dawn * 1.5), fall = d < 0.62 ? 1 - (d / 0.62) ** 2 : -Math.sin(((d - 0.62) / 0.38) * Math.PI) * -0.09; s2.y -= fall * (s2.y + s2.size); } // it drops in and bounces
      const bump = s.over === id && a === CHOOSE && !moving ? 1 : 0, was = size.get(`${id}+`) ?? 0, up = ease(was, bump, 9, dt); size.set(`${id}+`, up);
      s2.size *= 1 + up * 0.1;
      const room = (at: number, spot: Spot) => (spot.alpha ? spot.size * (at === CHOOSE ? 1.1 : 1) : 0);
      puts.push({ id, el, spot: s2, most: moving ? Math.max(room(a, one), room(b, two)) : room(a, one) });
      // The lamp is whichever marble the page is about.
      const lit = pager.scene === PALANTIR ? 'palantir' : pager.scene >= CREATE ? 'mine' : a === CHOOSE && !moving && s.over ? s.over : s.lead;
      if (id === lit) { const q = atOnce ? 1 : 1 - Math.exp(-(moving ? 14 : 7) * dt); lamp[0] = lerp(lamp[0], s2.x, q); lamp[1] = lerp(lamp[1], s2.y, q); lamp[2] = lerp(lamp[2], s2.size / 2, q); }
    }
    putAll(puts);

    // The pour. A new colour waits for the one before it, which hurries.
    const want = wanted();
    if (s.mixing && pager.scene === CREATE && !moving && over !== NIGHT) { if (pour >= 1) under = want; over = want; } // colour being mixed changes where it lies
    else if (want !== over && pour >= 1) {
      under = over; over = want; pour = atOnce ? 1 : 0;
      const night = want === NIGHT || (under === NIGHT && paintedScene === PALANTIR), src = roll.t < 1 ? { x: roll.way > 0 ? innerWidth : 0, y: innerHeight * 0.5 } : { x: lamp[0], y: lamp[1] };
      from = { ...src, rise: want === NIGHT && night ? 1 : 0 }; paintedScene = pager.scene;
      if (theme) theme.content = toHex(want.mid);
    }
    if (pour < 1) pour = Math.min(1, pour + dt / (want !== over ? 0.4 : 1.35));

    const g = moving ? flight : 0;
    for (let i = 0; i < 3; i++) pan[i] = lerp(VIEW[a]![i]!, VIEW[b]![i]!, g);
    pan[2] *= 1 - Math.sin(Math.PI * g) * 0.1;
    read.start(); read.add(brand);
    for (const [i, much] of moving ? [[a, 1 - g], [b, g]] as const : [[a, 1]] as const) for (const el of scenes[i]!.querySelectorAll('[data-read]')) read.add(el, much);

    const state = pager.scene === HOME ? s.hero : pager.scene === CHOOSE ? (s.over ? 'speaking' : 'idle') : pager.scene === CUSTOMIZE ? s.state : pager.scene === PALANTIR ? s.night : 'speaking';
    const level = atOnce ? 0 : state === 'speaking' || state === 'listening' ? voiceLevel(now) : 0;
    voiceClock += dt; while (voiceClock > 1 / 24) { voiceClock -= 1 / 24; voice.copyWithin(1, 0); voice[0] = level; }
    lamp[3] = ease(lamp[3], 0.45 + level * 0.6, 12, dt);
    if (!atOnce) time += dt * (1 + (moving ? 2.4 * Math.sin(Math.PI * t) : 0));
  };

  const draw = (dt: number) => {
    const { list, busy } = pieces.step(dt);
    if (!stone) return;
    since += dt; const lively = place.from !== place.to || pour < 1 || dawn < 1 || roll.t < 1 || pager.moving;
    const due = since > 1 / 34 || lively; if (!due && !busy) return;
    if (calm() && !lively && !busy && still++ > 30 && since < 0.25) return; if (lively || busy) still = 0;
    const w = innerWidth, h = innerHeight, k = 1 - (1 - pour) ** 2.2, far = from.rise ? h + 220 : Math.hypot(Math.max(from.x, w - from.x), Math.max(from.y, h - from.y)) + 220;
    const pose: Pose = {
      time, pan, a: under, b: over, pour: pour >= 1 ? { x: 0, y: 0, reach: 0, rise: 0 } : { x: from.x, y: from.y, reach: k * far, rise: from.rise },
      light: lamp, voice, read, hand: pieces.hand,
    };
    if (pour >= 1) pose.a = over;
    stone.draw(pose, list, due); if (due) since = 0;
    // Too slow for this machine: the liquid is drawn coarser. It is soft, so it hardly shows.
    if (lively && dt > 0) { slow = lerp(slow, dt, 0.08); if (++frames > 50 && slow > 1 / 38 && stone.share > 0.26) { stone.share *= 0.78; frames = 0; slow = 0; } }
  };
  const stops = [onTick(move), onTick(draw, true)];

  return {
    pager, canvas,
    /** Changes the marble the page wears, and rolls it in if it is being looked at. */
    lead(id: PaletteName) {
      const s = ui.get(); if (id === s.lead) return;
      const n = BUILT_INS.length, d = (BUILT_INS.indexOf(id) - BUILT_INS.indexOf(s.lead) + n) % n;
      if (pager.scene === CUSTOMIZE && !pager.moving) roll = { from: s.lead, way: d <= n / 2 ? 1 : -1, t: 0 };
      ui.set({ lead: id });
    },
    marble: (id: string) => marbles.get(id)?.querySelector('canvas') ?? null,
    stop() { stops.forEach(f => f()); unlisten(); pieces.stop(); },
  };
}
export type Stage = ReturnType<typeof createStage>;
