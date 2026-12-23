// A page of scenes: everything that moves is drawn each frame from one place in one list (pager.ts): the photograph
// behind, the marbles between their slots, the words. The home page and the Palantir's are each one of these.
import { linear } from './color';
import { listen } from './gestures';
import { createPager } from './pager';
import { PLACES, type Place, type PlaceName } from './places';
import { voiceLevel } from '../simulated';
import { createSky, type Lamp, type Panel } from './sky';
import { calm, ease, onTick } from './tick';

export interface Spot { x: number; y: number; size: number; alpha: number }
export interface Script {
  /** What each scene is called in the address; the first has no name. */
  hash: readonly string[];
  /** The place a scene is in. It may change while the page rests there. */
  place(scene: number): PlaceName;
  /** Where each marble (`data-marble`) is in a scene. */
  marbles: Record<string, (scene: number) => Spot>;
  /** The marble that lights the place, and the two colours of its light. */
  lamp(scene: number): { id: string; colors: readonly [string, string] };
  /** What the marble is doing, so its light can move with its voice. */
  state(scene: number): string;
  /** A scene has been entered (once at the start too). */
  enter(scene: number, before: number): void;
  /** Places to fetch once the page is up. */
  soon?: readonly PlaceName[];
}
export const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const talks = (state: string) => state === 'speaking' || state === 'listening';

/** The browser's own bars wear the colour of the place. */
let bar = '';
export function wear(name: PlaceName) { if (bar !== name) { bar = name; document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PLACES[name].tone); } }
/** The place as a plain picture, for a browser without WebGL2. */
export function plain(name: PlaceName) { const p: Place = PLACES[name], [x, y] = innerWidth / innerHeight < 0.9 ? p.tall : p.wide; return `linear-gradient(rgb(0 0 0 / ${Math.max(0, p.shade[2]) + p.shade[1] / 3}) 0 0), url(/places/${p.src}-s.webp) ${x * 100}% ${y * 100}% / cover ${p.tone}`; }
/** Where a slot (`data-slot`) stands. */
export function slotIn(root: HTMLElement, name: string): Spot { const r = root.querySelector(`[data-slot="${name}"]`)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width, alpha: 1 } : { x: innerWidth / 2, y: innerHeight / 2, size: 200, alpha: 0 }; }

export function createFilm(root: HTMLElement, canvas: HTMLCanvasElement, script: Script) {
  const { hash } = script, count = hash.length, sky = createSky(canvas); document.documentElement.classList.toggle('plain', !sky);
  const first = Math.max(0, hash.indexOf(location.hash.slice(1))), pager = createPager(count, first), unlisten = listen(pager, count);
  const scenes = [...root.querySelectorAll<HTMLElement>('[data-scene]')], marbles = Object.keys(script.marbles).map(id => [id, root.querySelector<HTMLElement>(`[data-marble="${id}"]`)!] as const);
  let scene = first, shown = script.place(first), was = shown, cross = 1, way = 1, dawn = 0, drawnAt = 0;
  const hand = [0, 0], aim = [0, 0], lamp: Lamp = { x: innerWidth / 2, y: innerHeight / 2, r: 200, strength: 0.6, a: [1, 1, 1], b: [1, 1, 1] };
  const onHand = (e: PointerEvent) => { aim[0] = (e.clientX / innerWidth) * 2 - 1; aim[1] = (e.clientY / innerHeight) * 2 - 1; }; addEventListener('pointermove', onHand, { passive: true });
  const onHash = () => { const n = hash.indexOf(location.hash.slice(1)); if (n >= 0) pager.go(n); }; addEventListener('hashchange', onHash);
  script.enter(first, first);

  const width = new Map<HTMLElement, number>();
  /** Puts a marble in its place. It is only ever drawn at one size a scene, and scaled on the way, so nothing is redrawn. */
  function put(el: HTMLElement, s: Spot, most: number) {
    const on = s.alpha > 0.004; if ((el.style.display !== 'none') !== on) el.style.display = on ? '' : 'none'; if (!on) return;
    let w = width.get(el) ?? 0; if (most > w + 1 || w > most * 1.35) { w = Math.round(most); width.set(el, w); el.style.width = el.style.height = `${w}px`; }
    el.style.transform = `translate(${s.x - w / 2}px, ${s.y - w / 2}px) scale(${s.size / w})`; el.style.opacity = s.alpha > 0.996 ? '' : s.alpha.toFixed(3);
  }
  function words(a: number, b: number, t: number) {
    const moving = a !== b, dir = moving ? Math.sign(b - a) : 1;
    scenes.forEach((el, i) => {
      const on = i === a || (moving && i === b); if ((el.style.visibility === 'visible') !== on) el.style.visibility = on ? 'visible' : 'hidden'; if (el.inert === (i === pager.scene)) el.inert = i !== pager.scene; if (!on) return;
      for (const p of el.querySelectorAll<HTMLElement>('[data-in]')) {
        const late = Math.min(0.2, +p.dataset.in! * 0.05), k = !moving ? smooth(dawn * 1.6 - late * 3) : i === a ? 1 - smooth((t - late * 0.3) / 0.36) : smooth((t - 0.56 - late) / (0.44 - late)); p.style.opacity = k > 0.996 ? '' : k.toFixed(3);
        const off = (1 - k) * 34 * (moving && i === a ? -dir : dir); p.style.transform = Math.abs(off) > 0.1 ? `translateY(${off.toFixed(1)}px)` : '';
      }
    });
  }
  const stops = [onTick((dt, now) => {
    const still = calm(); pager.step(dt, still); const { from: a, to: b, t } = pager.place(), moving = a !== b; dawn = still ? 1 : Math.min(1, dawn + dt / 1.6);
    if (pager.scene !== scene) { const before = scene; scene = pager.scene; script.enter(scene, before); history.replaceState(null, '', hash[scene] ? `#${hash[scene]}` : location.pathname + location.search); }
    if (root.dataset.moving !== String(moving)) root.dataset.moving = String(moving);
    words(a, b, t);
    const { id: lit, colors } = script.lamp(scene);
    for (const [id, el] of marbles) {
      const at = script.marbles[id]!, p = at(a), q = moving ? at(b) : p;
      const m: Spot = moving ? { x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) - Math.sin(Math.PI * t) * 24, size: lerp(p.size, q.size, t), alpha: p.alpha === q.alpha ? p.alpha : p.alpha > q.alpha ? 1 - smooth(t / 0.45) : smooth((t - 0.4) / 0.45) } : p;
      put(el, m, Math.max(p.alpha ? p.size : 0, q.alpha ? q.size : 0));
      if (id === lit) { const k = still ? 1 : 1 - Math.exp(-12 * dt); lamp.x = lerp(lamp.x, m.x, k); lamp.y = lerp(lamp.y, m.y, k); lamp.r = lerp(lamp.r, m.size / 2, k); }
    }
    lamp.strength = still ? 0.55 : ease(lamp.strength, 0.55 + (talks(script.state(scene)) ? voiceLevel(now) * 0.75 : 0), 10, dt);
    const k = still ? 1 : 1 - Math.exp(-4 * dt), [ca, cb] = [linear(colors[0]), linear(colors[1])]; lamp.a = lamp.a.map((v, i) => lerp(v, ca[i]!, k)); lamp.b = lamp.b.map((v, i) => lerp(v, cb[i]!, k));
    for (const i of [0, 1]) hand[i] = still ? 0 : ease(hand[i]!, aim[i]!, 3, dt);
  }), onTick(dt => {
    const { from: a, to: b, t } = pager.place(), moving = a !== b, want = script.place(pager.scene);
    if (moving) { was = script.place(a); shown = script.place(b); cross = 1; way = Math.sign(b - a); }
    else if (want !== shown && cross >= 1) { if (!sky || sky.has(want)) { was = shown; shown = want; cross = calm() ? 1 : 0; } else sky.ready(want); }
    if (cross < 1) cross = Math.min(1, cross + dt / 1.35);
    const mix = moving ? t : cross < 1 ? smooth(cross) : 1, name = mix > 0.5 ? shown : was, place: Place = PLACES[name], foot = place.foot ?? place.ink; wear(name);
    if (root.dataset.ink !== place.ink) root.dataset.ink = place.ink; if (root.dataset.foot !== foot) root.dataset.foot = foot;
    if (!sky) { if (document.body.dataset.place !== shown) { document.body.dataset.place = shown; document.body.style.background = plain(shown); } return; }
    if (calm() && !moving && performance.now() - drawnAt < 200) return; drawnAt = performance.now();
    const panels: Panel[] = [...root.querySelectorAll<HTMLElement>('[data-flute]')].map(el => { const r = el.getBoundingClientRect(), on = el.closest<HTMLElement>('.scene')?.style.visibility === 'visible' ? +(el.style.opacity || 1) : 0; return { x: r.left, y: r.top, w: r.width, h: r.height, on, dim: 1 }; });
    sky.draw(calm() ? 0 : dt, mix < 1 ? was : shown, shown, mix < 1 ? mix : 0, way, lamp, panels, hand);
  }, true)];
  const soon = setTimeout(() => script.soon?.forEach(n => sky?.ready(n)), 1200);
  return {
    pager,
    /** Which way the next change of place passes, and what to fetch for it. */
    toward(name: PlaceName, from: PlaceName) { const n = Object.keys(PLACES); way = n.indexOf(name) >= n.indexOf(from) ? 1 : -1; sky?.ready(name); },
    /** Where a point of a photograph stands on the screen, once it is there. */
    point: (name: PlaceName, u: number, v: number) => (sky?.has(name) ? sky.spot(name, u, v, hand) : null),
    stop() { clearTimeout(soon); stops.forEach(f => f()); unlisten(); removeEventListener('pointermove', onHand); removeEventListener('hashchange', onHash); sky?.stop(); },
  };
}
export type Film = ReturnType<typeof createFilm>;
