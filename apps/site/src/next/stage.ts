// Everything that moves, drawn each frame from one place in one list of scenes (home/pager.ts): the place behind, the
// marble between its slots, the words. Changing marble changes the place too, through the same fluted glass.
import type { PaletteName } from 'talking-marble';
import { listen } from '../home/gestures';
import { createPager } from '../home/pager';
import { createStore } from '../kit/store';
import { calm, ease, onTick } from '../kit/tick';
import { colorsOf, type Colors } from '../palettes';
import { voiceLevel } from '../simulated';
import { linear } from '../stone/worlds';
import { PLACES, type Place, type PlaceName } from './places';
import { createSky, type Lamp, type Panel } from './sky';

export const HOME = 0, MARBLES = 1, CREATE = 2, GET = 3, PALANTIR = 4, COUNT = 5;
const HASH = ['', 'marbles', 'create', 'install', 'palantir'];
export const ui = createStore({
  scene: HOME as number, ink: 'light' as 'light' | 'dark', foot: 'light' as 'light' | 'dark', lead: 'pearl' as PaletteName, hero: 'speaking', state: 'speaking', emotion: 'none', night: 'searching', nightEmotion: 'none',
  mine: colorsOf('pearl') as Colors, look: {} as Record<string, number>, mixing: false,
});
const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); }, lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Where the statue's lips end, in its photograph. */
const LIPS = [0.3285, 0.3315] as const;
interface Spot { x: number; y: number; size: number; alpha: number }

export function createStage(root: HTMLElement, canvas: HTMLCanvasElement) {
  const sky = createSky(canvas); document.documentElement.classList.toggle('plain', !sky);
  const first = Math.max(0, HASH.indexOf(location.hash.slice(1))), pager = createPager(COUNT, first), unlisten = listen(pager, COUNT);
  const scenes = [...root.querySelectorAll<HTMLElement>('[data-scene]')], one = root.querySelector<HTMLElement>('[data-marble="one"]')!, globe = root.querySelector<HTMLElement>('[data-marble="palantir"]')!;
  ui.set({ scene: first });
  let shown: PlaceName = 'home', was: PlaceName = 'home', cross = 1, way = 1, dawn = 0, drawnAt = 0; const hand = [0, 0], aim = [0, 0], lamp: Lamp = { x: innerWidth / 2, y: innerHeight / 2, r: 200, strength: 0.6, a: [1, 1, 1], b: [1, 1, 1] };
  const placeOf = (n: number): PlaceName => (n === HOME ? 'home' : n === MARBLES ? ui.get().lead as PlaceName : n === CREATE ? 'water' : n === GET ? 'columns' : 'palantir');
  shown = was = placeOf(first);
  const onHand = (e: PointerEvent) => { aim[0] = (e.clientX / innerWidth) * 2 - 1; aim[1] = (e.clientY / innerHeight) * 2 - 1; }; addEventListener('pointermove', onHand, { passive: true });
  const slot = (name: string): Spot => { const r = root.querySelector(`[data-slot="${name}"]`)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width, alpha: 1 } : { x: innerWidth / 2, y: innerHeight / 2, size: 200, alpha: 0 }; };
  function spot(id: 'one' | 'palantir', n: number): Spot {
    if (id === 'palantir') { const s = slot('palantir'); return n === PALANTIR ? s : { ...s, y: s.y + innerHeight * 0.4, size: s.size * 0.7, alpha: 0 }; }
    if (n === PALANTIR) { const s = slot('palantir'); return { ...s, size: s.size * 0.4, alpha: 0 }; }
    return slot(['home', 'marbles', 'create', 'get'][n]!);
  }
  const width = new Map<HTMLElement, number>(); let light: [number[], number[]] = [[1, 1, 1], [1, 1, 1]];
  function put(el: HTMLElement, s: Spot, most: number) {
    const on = s.alpha > 0.004; if ((el.style.display !== 'none') !== on) el.style.display = on ? '' : 'none'; if (!on) return;
    let w = width.get(el) ?? 0; if (most > w + 1 || w > most * 1.35) { w = Math.round(most); width.set(el, w); el.style.width = el.style.height = `${w}px`; }
    el.style.transform = `translate(${s.x - w / 2}px, ${s.y - w / 2}px) scale(${s.size / w})`; el.style.opacity = s.alpha > 0.996 ? '' : s.alpha.toFixed(3);
  }
  const stops = [onTick((dt, now) => {
    const s = ui.get(), still = calm(); pager.step(dt, still); const { from: a, to: b, t } = pager.place(), moving = a !== b; dawn = still ? 1 : Math.min(1, dawn + dt / 1.6);
    if (pager.scene !== s.scene) {
      const n = pager.scene; if (n === CREATE && s.scene < CREATE && !s.mixing && Object.keys(s.look).length === 0) ui.set({ mine: colorsOf(s.lead) });
      ui.set({ scene: n }); history.replaceState(null, '', HASH[n] ? `#${HASH[n]}` : location.pathname + location.search);
    }
    scenes.forEach((el, i) => {
      const on = i === a || (moving && i === b); if ((el.style.visibility === 'visible') !== on) el.style.visibility = on ? 'visible' : 'hidden'; if (el.inert === (i === pager.scene)) el.inert = i !== pager.scene; if (!on) return;
      const dir = b === a ? 1 : Math.sign(b - a);
      for (const p of el.querySelectorAll<HTMLElement>('[data-in]')) {
        const late = Math.min(0.2, +p.dataset.in! * 0.05), k = !moving ? smooth(dawn * 1.6 - late * 3) : i === a ? 1 - smooth((t - late * 0.3) / 0.36) : smooth((t - 0.56 - late) / (0.44 - late)); p.style.opacity = k > 0.996 ? '' : k.toFixed(3); p.style.setProperty('--shift', '0');
        const off = (1 - k) * 34 * (moving && i === a ? -dir : dir); p.style.transform = off > 0.1 || off < -0.1 ? `translateY(${off.toFixed(1)}px)` : '';
      }
    });
    for (const [el, id] of [[one, 'one'], [globe, 'palantir']] as const) {
      const p = spot(id, a), q = moving ? spot(id, b) : p, m: Spot = moving ? { x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) - Math.sin(Math.PI * t) * 24, size: lerp(p.size, q.size, t), alpha: p.alpha === q.alpha ? p.alpha : p.alpha > q.alpha ? 1 - smooth(t / 0.45) : smooth((t - 0.4) / 0.45) } : p;
      put(el, m, Math.max(p.alpha ? p.size : 0, q.alpha ? q.size : 0)); if ((pager.scene === PALANTIR) === (id === 'palantir')) { const k = still ? 1 : 1 - Math.exp(-12 * dt); lamp.x = lerp(lamp.x, m.x, k); lamp.y = lerp(lamp.y, m.y, k); lamp.r = lerp(lamp.r, m.size / 2, k); }
    }
    const state = s.scene === HOME ? s.hero : s.scene === MARBLES ? s.state : s.scene === PALANTIR ? s.night : 'speaking', talks = state === 'speaking' || state === 'listening'; lamp.strength = ease(lamp.strength, 0.55 + (talks && !still ? voiceLevel(now) * 0.75 : 0), 10, dt);
    const glow = s.scene === PALANTIR ? ['#ff5a1e', '#ff2a08'] : [getComputedStyle(document.documentElement).getPropertyValue('--p1') || '#ffffff', getComputedStyle(document.documentElement).getPropertyValue('--p2') || '#ffffff']; light = [linear(glow[0]!.trim()), linear(glow[1]!.trim())];
    const k = 1 - Math.exp(-4 * dt); lamp.a = lamp.a.map((v, i) => lerp(v, light[0][i]!, k)); lamp.b = lamp.b.map((v, i) => lerp(v, light[1][i]!, k));
    for (const i of [0, 1]) hand[i] = still ? 0 : ease(hand[i]!, aim[i]!, 3, dt);
  }), onTick(dt => {
    const { from: a, to: b, t } = pager.place(), moving = a !== b, want = placeOf(pager.scene);
    if (moving) { was = placeOf(a); shown = placeOf(b); cross = 1; way = Math.sign(b - a); }
    else if (want !== shown && cross >= 1) { if (!sky || sky.has(want)) { was = shown; shown = want; cross = calm() ? 1 : 0; } else sky.ready(want); }
    if (cross < 1) cross = Math.min(1, cross + dt / 1.35);
    const mix = moving ? t : cross < 1 ? smooth(cross) : 1, place: Place = PLACES[mix > 0.5 ? shown : was], ink = place.ink, foot = place.foot ?? ink; if (ui.get().ink !== ink || ui.get().foot !== foot) ui.set({ ink, foot });
    if (!sky) { const q: Place = PLACES[shown], [x, y] = innerWidth / innerHeight < 0.9 ? q.tall : q.wide, still = `linear-gradient(rgb(0 0 0 / ${q.shade[2] + q.shade[1] / 3}) 0 0), url(/places/${q.src}-s.webp) ${x * 100}% ${y * 100}% / cover ${q.tone}`; if (document.body.dataset.place !== shown) { document.body.dataset.place = shown; document.body.style.background = still; } return; }
    if (calm() && !moving && performance.now() - drawnAt < 200) return; drawnAt = performance.now();
    const panels: Panel[] = [...root.querySelectorAll<HTMLElement>('[data-flute]')].map(el => { const r = el.getBoundingClientRect(), on = el.closest<HTMLElement>('.scene')?.style.visibility === 'visible' ? +(el.style.opacity || 1) : 0; return { x: r.left, y: r.top, w: r.width, h: r.height, on, dim: 1 }; });
    sky.draw(calm() ? 0 : dt, mix < 1 ? was : shown, shown, mix < 1 ? mix : 0, way, lamp, panels, hand);
  }, true)];
  const soon = setTimeout(() => (['pearl', 'water', 'columns'] as const).forEach(n => sky?.ready(n)), 1200);
  return { pager, lips: () => sky?.has('home') ? sky.spot('home', LIPS[0], LIPS[1], hand) : null, lead(id: PaletteName) { const n = Object.keys(PLACES); way = n.indexOf(id) >= n.indexOf(ui.get().lead) ? 1 : -1; sky?.ready(id as PlaceName); ui.set({ lead: id }); }, stop() { clearTimeout(soon); stops.forEach(f => f()); unlisten(); removeEventListener('pointermove', onHand); sky?.stop(); } };
}
export type Stage = ReturnType<typeof createStage>;
