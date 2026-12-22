// Runs the page: reads the scroll, moves the camera, draws the world, and stands the real marbles (ordinary
// `<TalkingMarble>`s in the page) exactly where the scene says they are. React only hears about changes that matter.
import { hexToRgb } from './color';
import { deviceTier } from '../perf';
import { voiceLevel } from '../simulated';
import { cameraOf, createWorld, floorAt, project, WAVE, type Ball, type Camera, type Pane } from './draw';
import { PALANTIR, between, slotOf, stopsFor, type View } from './views';

export const SHOTS = ['top', 'speak', 'styles', 'make', 'palantir', 'guide'] as const;
export type ShotId = (typeof SHOTS)[number];
/** What React needs to know: the shot in view, the step within `speak`, and which marbles are worth drawing. */
export interface Scene { shot: ShotId; step: number; six: boolean; home: boolean; palantir: boolean; live: boolean }
/** What React tells the engine: which of the six is chosen, everyone's colours, and whether each voice is on. */
export interface Cast { chosen: number; colors: string[][]; talking: number; palantirTalking: number; palantirInks: string[]; paused: boolean }

const BOX = 1.28; // the Palantir's box, in radii: room for its light
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const step = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function startEngine(refs: { world: HTMLCanvasElement; mirror: HTMLCanvasElement; balls: HTMLElement[]; palantir: HTMLElement }, onScene: (s: Scene) => void) {
  const { world: canvas, mirror } = refs;
  const world = createWorld(canvas);
  const ink = mirror.getContext('2d', { alpha: false })!;
  const root = document.documentElement;
  root.dataset.world = world ? 'loading' : 'off';
  const low = deviceTier() === 'low';
  const stoneSide = low ? 1024 : 2048;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let cast: Cast = { chosen: 0, colors: [], talking: 0, palantirTalking: 0, palantirInks: ['#9c1203', '#ff5c08', '#ffd27a'], paused: false };
  let inks: Ball['inks'][] = [], palInks: Ball['inks'] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  let W = 0, H = 0, tall = false, base = 0, small = 0, palBase = 0, quality = low ? 0.7 : 1;
  let stops: { y: number; view: View }[] = [];
  let shots: { id: ShotId; top: number; hold: number; panes: HTMLElement[]; texts: HTMLElement[] }[] = [];
  let glass: { el: HTMLElement; r: number; pane: HTMLElement | null }[] = [];
  let scene: Scene | null = null, camera: Camera | null = null;
  let y = -1, time = 0, last = 0, drawn = 0, spent = 0, raf = 0, dirty = 4, weak = false;
  let paces: number[] = [];
  const wave = new Float32Array(WAVE);
  let level = 0, waveClock = 0, touch: [number, number, number] = [0, 0, 99];
  let px = 0, py = 0, ex = 0, ey = 0;

  /** Measures the page: where each shot begins and holds, and how large the marbles get. */
  function measure() {
    W = root.clientWidth; H = innerHeight; tall = W / H < 0.9;
    const path = stopsFor(tall);
    shots = SHOTS.map(id => {
      const el = document.getElementById(id)!, box = el.getBoundingClientRect();
      return { id, top: box.top + scrollY, hold: Math.max(1, box.height - H), panes: [...el.querySelectorAll<HTMLElement>('.pane')], texts: [...el.querySelectorAll<HTMLElement>('[data-refract]')] };
    });
    stops = path.map(s => { const shot = shots.find(x => x.id === s.shot)!; return { y: shot.top + shot.hold * s.at, view: s.view }; });
    glass = [...document.querySelectorAll<HTMLElement>('[data-glass]')].map(el => ({ el, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, pane: el.closest('.pane') }));
    const sizeAt = (v: View, p: number[], r: number) => { const q = project(cameraOf(v, W, H), p, r, W, H); return q ? q.r * 2 : 0; };
    base = Math.ceil(Math.max(...path.filter(s => !s.view.spread && !s.view.source).map(s => sizeAt(s.view, [0, 1, 0], 1))));
    small = Math.ceil(Math.max(...path.filter(s => s.view.spread).map(s => sizeAt(s.view, slotOf(4, tall), 1))) * 1.06);
    palBase = Math.ceil(Math.max(...path.filter(s => s.view.source).map(s => sizeAt(s.view, PALANTIR, PALANTIR[1]))) * BOX);
    sizeBalls();
    refs.palantir.style.width = refs.palantir.style.height = `${palBase}px`;
    fit();
    const mw = Math.min(low ? 420 : 720, W);
    mirror.width = Math.round(mw); mirror.height = Math.round((mw * H) / W);
    dirty = 4;
  }
  function sizeBalls() {
    refs.balls.forEach((el, i) => { const s = `${i === cast.chosen ? base : small}px`; if (el.style.width !== s) el.style.width = el.style.height = s; });
  }
  /** Never more than 1.5 device pixels a CSS pixel: past that the eye gains nothing in soft light. */
  function fit() { const k = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5) * quality; world?.resize(Math.round(W * k), Math.round(H * k)); }

  function viewAt(at: number): View {
    if (reduce.matches) { // no travel: each shot is a still
      let best = stops[0]!;
      for (const s of stops) if (Math.abs(s.y - at) < Math.abs(best.y - at)) best = s;
      return best.view;
    }
    let i = 0;
    while (i < stops.length - 1 && stops[i + 1]!.y <= at) i++;
    const a = stops[i]!, b = stops[i + 1];
    return b ? between(a.view, b.view, smooth(clamp((at - a.y) / Math.max(1, b.y - a.y)))) : a.view;
  }

  function drawMirror(live: Set<HTMLElement>) {
    const k = mirror.width / W;
    ink.globalAlpha = 1;
    if (world && !world.failed) ink.drawImage(canvas, 0, 0, mirror.width, mirror.height);
    else { ink.fillStyle = '#dfe2e5'; ink.fillRect(0, 0, mirror.width, mirror.height); }
    // The large words behind the marble are in the picture it bends.
    for (const s of shots) for (const el of s.texts) {
      const pane = el.closest<HTMLElement>('.pane')!;
      if (!live.has(pane)) continue;
      const css = getComputedStyle(el), box = el.getBoundingClientRect(), size = parseFloat(css.fontSize);
      if (!box.width || css.visibility === 'hidden') continue;
      ink.globalAlpha = Number(pane.style.opacity || 1) * Number(css.opacity);
      ink.font = `${css.fontWeight} ${size * k}px ${css.fontFamily}`;
      if ('letterSpacing' in ink) ink.letterSpacing = `${(parseFloat(css.letterSpacing) || 0) * k}px`;
      ink.fillStyle = css.color; ink.textBaseline = 'alphabetic';
      const m = ink.measureText(el.textContent!), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
      ink.fillText(el.textContent!, box.left * k, box.top * k + (box.height * k - up - down) / 2 + up);
    }
    ink.globalAlpha = 1;
  }

  const place = (el: HTMLElement, q: ReturnType<typeof project>, size: number, seen: number, grow = 1) => {
    const on = q !== null && seen > 0.01 && q.r > 0.5 && q.x + q.r * 1.4 > 0 && q.x - q.r * 1.4 < W && q.y + q.r * 1.4 > 0 && q.y - q.r * 1.4 < H;
    // Its own fallback picture sets `visibility`, so an unseen marble is also made clear.
    el.style.visibility = on ? '' : 'hidden';
    if (!on) { el.style.opacity = '0'; return false; }
    el.style.transform = `translate3d(${(q.x - size / 2).toFixed(2)}px, ${(q.y - size / 2).toFixed(2)}px, 0) scale(${((q.r * 2 * grow) / size).toFixed(4)})`;
    el.style.opacity = seen > 0.995 ? '' : seen.toFixed(3);
    return true;
  };

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const gap = last ? now - last : 16;
    const target = scrollY, still = reduce.matches;
    // A wheel's notches become one glide; a finger is followed closely.
    const before = y;
    y = y < 0 || still || Math.abs(target - y) < 0.4 ? target : y + (target - y) * (1 - Math.exp(-gap / 85));
    ex += (px - ex) * (1 - Math.exp(-gap / 260)); ey += (py - ey) * (1 - Math.exp(-gap / 260));
    const moving = Math.abs(y - before) > 0.05 || Math.abs(px - ex) + Math.abs(py - ey) > 0.004;
    last = now;
    if ((still || cast.paused) && !moving && dirty <= 0) return;
    // At rest the light drifts at 30 frames a second; a journey gets every frame.
    if (!moving && dirty <= 0 && (weak || now - drawn < 30)) return;
    const dt = Math.min(0.1, (now - (drawn || now)) / 1000);
    if (drawn) watch(now - drawn, moving);
    drawn = now; dirty--;
    const run = !still && !cast.paused;
    if (run) time += dt;

    const shotAt = shots.filter(s => y >= s.top - H * 0.5).pop() ?? shots[0]!;
    const atPalantir = shotAt.id === 'palantir';
    const goal = run ? voiceLevel(now / 1000) * (atPalantir ? cast.palantirTalking : cast.talking) : 0;
    level += (goal - level) * (1 - Math.exp(-dt * (goal > level ? 14 : 5)));
    for (waveClock += dt; waveClock > 1 / 30; waveClock -= 1 / 30) { wave.copyWithin(1, 0); wave[0] = level; }
    if (touch[2] < 9) touch = [touch[0], touch[1], touch[2] + dt];

    let v = viewAt(y);
    if (run && !tall) v = { ...v, eye: [v.eye[0] + ex * 0.45, v.eye[1] - ey * 0.22 * Math.min(1, v.eye[1]), v.eye[2]] };
    const c = (camera = cameraOf(v, W, H));

    // The words of each shot come and go with it.
    const live = new Set<HTMLElement>();
    for (const s of shots) {
      const into = (y - s.top) / H, out = (y - s.top - s.hold) / H;
      const o = Math.min(s.id === 'top' ? 1 : step(-0.5, -0.12, into), s.id === 'guide' ? 1 : 1 - step(0.06, 0.42, out));
      for (const p of s.panes) {
        const text = still ? (o > 0.5 ? '' : '0') : o > 0.995 ? '' : o.toFixed(3);
        if (p.style.opacity !== text) p.style.opacity = text;
        p.style.visibility = o < 0.004 ? 'hidden' : '';
        if (o >= 0.004) live.add(p);
      }
    }
    const panes: Pane[] = [];
    for (const g of glass) {
      if (g.pane && !live.has(g.pane)) continue;
      const b = g.el.getBoundingClientRect();
      if (b.width && b.bottom > 0 && b.top < H) panes.push({ x: b.left, y: b.top, w: b.width, h: b.height, r: g.r, s: g.pane ? Number(g.pane.style.opacity || 1) : 1 });
    }

    // The marbles: the chosen one goes from home to its place among the six and back; the others rise around it.
    const s = v.spread, balls: Ball[] = [];
    let six = false, home = false;
    const order = [cast.chosen, ...refs.balls.map((_, i) => i).filter(i => i !== cast.chosen)];
    for (const i of order) {
      const mine = i === cast.chosen, slot = slotOf(i, tall);
      const g = mine ? smooth(s) : step(0.45 + i * 0.05, 0.8 + i * 0.035, s);
      const b: Ball = mine ? { x: slot[0] * g, y: 1, z: slot[2] * g, r: 1, inks: inks[i] ?? palInks, clear: 1 }
        : { x: slot[0], y: Math.max(g, 0.001), z: slot[2], r: g, inks: inks[i] ?? palInks, clear: 1 };
      balls.push(b);
      const q = b.r > 0.02 ? project(c, [b.x, b.y, b.z], b.r, W, H) : null;
      const shown = place(refs.balls[i]!, q, mine ? base : small, q ? Math.exp(-Math.pow(Math.max(0, q.d - 17) * 0.05, 2)) * (1 - step(0.5, 0.8, v.night)) : 0);
      if (mine) home = shown; else six ||= shown;
    }
    const pq = project(c, PALANTIR, PALANTIR[1], W, H);
    const palantir = place(refs.palantir, pq, palBase, pq ? step(0.25, 0.75, v.night) : 0, BOX);
    balls.push({ x: PALANTIR[0], y: PALANTIR[1], z: PALANTIR[2], r: PALANTIR[1], inks: palInks, clear: 0 });

    const next: Scene = { shot: shotAt.id, step: 0, six, home, palantir, live: world !== null && !world.failed };
    const speak = shots.find(x => x.id === 'speak')!;
    next.step = clamp(Math.floor(((y - speak.top) / speak.hold) * 4 + 0.02), 0, 3);

    if (world) {
      const ok = world.draw({ view: v, width: W, height: H, time, balls, panes, wave, touch }, stoneSide);
      if (ok && root.dataset.world !== 'on') root.dataset.world = 'on';
      if (!ok) { if (world.failed) root.dataset.world = 'off'; else dirty = 4; }
    }
    drawMirror(live);
    if (!scene || (Object.keys(next) as (keyof Scene)[]).some(k => scene![k] !== next[k])) { scene = next; onScene(next); }
  }

  /**
   * A device that cannot keep up draws the world smaller, in bigger steps the further behind it is; one still far
   * behind at the smallest size keeps it for travelling, and lets it stand still at rest.
   */
  function watch(ms: number, moving: boolean) {
    if (ms > 4000) return; // the page was away
    paces.push(ms / (moving ? 21 : 45)); spent += ms;
    if (paces.length < 40 && (spent < 1600 || paces.length < 4)) return;
    const behind = paces.sort((a, b) => a - b)[paces.length >> 1]!; // the median: one hiccup is not a slow device
    paces = []; spent = 0;
    if (behind <= 1) return;
    const least = behind > 3 ? 0.3 : 0.5;
    if (quality > least) { quality = Math.max(least, quality * (behind > 3 ? 0.55 : 0.85)); fit(); dirty = Math.max(dirty, 1); }
    else if (behind > 3) weak = true;
  }

  const onPointer = (e: PointerEvent) => { if (e.pointerType === 'mouse') { px = (e.clientX / W) * 2 - 1; py = (e.clientY / H) * 2 - 1; } };
  const onPress = (e: PointerEvent) => {
    if (!camera || reduce.matches || (e.target as Element).closest?.('a, input, button:not(.ball), [data-glass]')) return;
    const at = floorAt(camera, e.clientX, e.clientY, W, H);
    if (at) touch = [at[0], at[1], 0];
  };
  const observer = new ResizeObserver(measure);
  observer.observe(document.getElementById('main')!);
  addEventListener('resize', measure);
  addEventListener('pointermove', onPointer, { passive: true });
  addEventListener('pointerdown', onPress, { passive: true });
  document.fonts?.ready.then(measure);
  measure();
  raf = requestAnimationFrame(frame);
  return {
    setCast(next: Cast) {
      cast = next;
      inks = next.colors.map(c => [hexToRgb(c[1]!), hexToRgb(c[2]!), hexToRgb(c[3]!)]);
      palInks = next.palantirInks.map(hexToRgb) as Ball['inks'];
      sizeBalls(); dirty = Math.max(dirty, 2);
    },
    remeasure: measure,
    dispose() {
      cancelAnimationFrame(raf); observer.disconnect();
      removeEventListener('resize', measure); removeEventListener('pointermove', onPointer); removeEventListener('pointerdown', onPress);
    },
  };
}

let trip = 0;
/** Travels the page to a shot at a calm pace, along the camera's own path. Any scroll of the visitor's own takes over. */
export function travel(id: string, offset = 0) {
  const el = document.getElementById(id);
  if (!el) return;
  const from = scrollY, to = el.getBoundingClientRect().top + scrollY + offset * innerHeight, far = Math.abs(to - from) / innerHeight;
  cancelAnimationFrame(trip);
  if (far < 0.02) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { scrollTo(0, to); return; }
  const length = Math.min(4200, 1100 + far * 420), t0 = performance.now();
  const stop = () => { cancelAnimationFrame(trip); for (const e of ['wheel', 'touchstart', 'keydown']) removeEventListener(e, stop); };
  for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, stop, { passive: true });
  const go = (now: number) => {
    const t = Math.min(1, (now - t0) / length), k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    scrollTo(0, from + (to - from) * k);
    if (t < 1) trip = requestAnimationFrame(go); else stop();
  };
  trip = requestAnimationFrame(go);
}
