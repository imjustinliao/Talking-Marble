// Runs the page: takes one step a gesture (steps.ts), directs the camera (film.ts), draws the world, and stands the real marbles (ordinary
// `<TalkingMarble>`s in the page) exactly where the scene says they are. React only hears about changes that matter.
import { hexToRgb } from './color';
import { deviceTier } from '../perf';
import { voiceLevel } from '../simulated';
import { cameraOf, createWorld, floorAt, project, WAVE, type Ball, type Camera, type Pane } from './draw';
import { createFilm, poseOf, viewOf, type Pose } from './film';
import { listenForSteps } from './steps';
import { PALANTIR, slotOf, stopsFor, type View } from './views';

export const SHOTS = ['top', 'listening', 'thinking', 'searching', 'speaking', 'styles', 'create', 'palantir', 'guide'] as const;
export type ShotId = (typeof SHOTS)[number];
/** What React needs to know: the scene, whether it is night, and which marbles are worth drawing. */
export interface Scene { shot: ShotId; six: boolean; home: boolean; palantir: boolean; dark: boolean; live: boolean }
/** What React tells the engine: which of the six is chosen, everyone's colours, and whether each voice is on. */
export interface Cast { chosen: number; colors: string[][]; talking: number; palantirTalking: number; palantirInks: string[]; paused: boolean }

const BOX = 1.28; // the Palantir's box, in radii: room for its light
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const step = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function startEngine(refs: { world: HTMLCanvasElement; balls: HTMLElement[]; palantir: HTMLElement }, onScene: (s: Scene) => void) {
  const { world: canvas } = refs;
  const world = createWorld(canvas);
  const root = document.documentElement;
  root.dataset.world = world ? 'loading' : 'off';
  const low = deviceTier() === 'low';
  const stoneSide = low ? 1024 : 2048;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let cast: Cast = { chosen: 0, colors: [], talking: 0, palantirTalking: 0, palantirInks: ['#9c1203', '#ff5c08', '#ffd27a'], paused: false };
  let inks: Ball['inks'][] = [], palInks: Ball['inks'] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  let W = 0, H = 0, tall = false, base = 0, small = 0, palBase = 0, quality = low ? 0.7 : 1;
  let shots: { id: ShotId; panes: HTMLElement[] }[] = [];
  // Where the camera stands in each scene: the middle of a slow push from a start to an end pose, and half its length.
  let marks: { shot: ShotId; pose: Pose; lean: Pose }[] = [];
  let mark = -1, want = 0, since = 0; // the scene, the one asked for, and the seconds spent there
  let upAt = 0; // when this scene's words were all up; 0 until they are
  let queued: { by: number; at: number } | null = null; // a step asked for while this scene's words were still coming up
  let film: ReturnType<typeof createFilm> | null = null, lean: Pose = [];
  const shown = new Map<ShotId, number>(); // how far each shot's words have come up, 0 to 1
  let glass: { el: HTMLElement; r: number; pane: HTMLElement | null }[] = [];
  let scene: Scene | null = null, camera: Camera | null = null;
  let time = 0, last = 0, drawn = 0, spent = 0, raf = 0, dirty = 4, weak = false, rising = false;
  let landed: ShotId | null = null; // the scene whose words are up
  let opened = true; // the opening picture has its words from the first frame
  const focus = !low && matchMedia('(pointer: fine)').matches; // words come into focus; a blur is too dear for a phone
  let paces: number[] = [];
  const wave = new Float32Array(WAVE);
  let level = 0, waveClock = 0, touch: [number, number, number] = [0, 0, 99];
  let px = 0, py = 0, ex = 0, ey = 0;

  /** Measures the page: where each shot begins and holds, and how large the marbles get. */
  function measure() {
    const wasTall = tall;
    W = root.clientWidth; H = innerHeight; tall = W / H < 0.9;
    const path = stopsFor(tall);
    shots = SHOTS.map(id => {
      return { id, panes: [...document.getElementById(id)!.querySelectorAll<HTMLElement>('.pane')] };
    });
    marks = SHOTS.map(id => {
      const [a, b] = path.filter(s => s.shot === id).map(s => poseOf(s.view)) as [Pose, Pose];
      return { shot: id, pose: a.map((v, k) => (v + b[k]!) / 2), lean: a.map((v, k) => (b[k]! - v) / 2) };
    });
    if (wasTall !== tall) mark = -1; // another set of pictures: stand in the new one at once
    glass = [...document.querySelectorAll<HTMLElement>('[data-glass]')].map(el => ({ el, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, pane: el.closest('.pane') }));
    const sizeAt = (v: View, p: number[], r: number) => { const q = project(cameraOf(v, W, H), p, r, W, H); return q ? q.r * 2 : 0; };
    base = Math.ceil(Math.max(...path.filter(s => !s.view.spread && !s.view.source).map(s => sizeAt(s.view, [0, 1, 0], 1))));
    small = Math.ceil(Math.max(...path.filter(s => s.view.spread).map(s => sizeAt(s.view, slotOf(4, tall), 1))) * 1.06);
    palBase = Math.ceil(Math.max(...path.filter(s => s.view.source).map(s => sizeAt(s.view, PALANTIR, PALANTIR[1]))) * BOX);
    sizeBalls();
    refs.palantir.style.width = refs.palantir.style.height = `${palBase}px`;
    fit();
    dirty = 4;
  }
  function sizeBalls() {
    refs.balls.forEach((el, i) => { const s = `${i === cast.chosen ? base : small}px`; if (el.style.width !== s) el.style.width = el.style.height = s; });
  }
  /** Never more than 1.5 device pixels a CSS pixel: past that the eye gains nothing in soft light. */
  function fit() { const k = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5) * quality; world?.resize(Math.round(W * k), Math.round(H * k)); }

  /** Moves the camera on by `dt`: to the scene asked for, in its own time, then slowly closer for as long as you stay. */
  function direct(dt: number, still: boolean): View {
    const m = marks[want]!, k = 1 - Math.exp(-dt / 0.5);
    if (want !== mark) since = 0; else if (!cast.paused) since += dt;
    const push = m.lean.map(v => (still ? 0 : v * (2 * step(0, 16, since) - 1)));
    if (!film || mark < 0 || still) {
      const opening = !film && !still && want === 0;
      film ??= createFilm(m.pose);
      film.cut(m.pose);
      lean = push;
      if (opening) { // the first picture settles in, from a little further back
        const far = [...m.pose]; far[0]! -= 0.22; far[1]! += 1.6; far[2]! += 0.7;
        film.cut(far); film.go(m.pose, 2.2);
      }
    } else if (want !== mark) film.go(m.pose);
    mark = want;
    lean = lean.map((v, i) => v + (push[i]! - v) * k);
    const pose = film.step(dt).map((v, i) => v + lean[i]!);
    // And it breathes, too slowly to notice.
    pose[0]! += Math.sin(time * 0.31) * 0.012; pose[2]! += Math.sin(time * 0.23) * 0.03;
    return viewOf(pose);
  }
  /** Every scene gets its moment (F-127): the next one cannot start until this one's words have been there to read. */
  const ready = () => want === mark && upAt > 0 && performance.now() - upAt > 600;
  /** Asks for a scene. */
  function go(to: number) {
    const next = Math.min(marks.length - 1, Math.max(0, to));
    if (next === want) return;
    want = next; dirty = Math.max(dirty, 2);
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
    const still = reduce.matches;
    const leansToMouse = !cast.paused && Math.abs(px - ex) + Math.abs(py - ey) > 0.004;
    if (!cast.paused) { ex += (px - ex) * (1 - Math.exp(-gap / 260)); ey += (py - ey) * (1 - Math.exp(-gap / 260)); }
    const moving = want !== mark || queued !== null || !film || film.done < 1 || leansToMouse || rising;
    last = now;
    if ((still || cast.paused) && !moving && dirty <= 0) return;
    // At rest the light drifts at 30 frames a second; a journey gets every frame.
    if (!moving && dirty <= 0 && (weak || now - drawn < 30)) return;
    const dt = Math.min(0.25, (now - (drawn || now)) / 1000); // a slow device keeps the film's time, in fewer frames
    if (drawn) watch(now - drawn, moving);
    drawn = now; dirty--;
    const run = !still && !cast.paused;
    if (run) time += dt;

    let v = direct(dt, still);
    const at = marks[mark]!, atPalantir = at.shot === 'palantir';
    const goal = run ? voiceLevel(now / 1000) * (atPalantir ? cast.palantirTalking : cast.talking) : 0;
    level += (goal - level) * (1 - Math.exp(-dt * (goal > level ? 14 : 5)));
    for (waveClock += dt; waveClock > 1 / 30; waveClock -= 1 / 30) { wave.copyWithin(1, 0); wave[0] = level; }
    if (touch[2] < 9) touch = [touch[0], touch[1], touch[2] + dt];

    if (!still && !tall) v = { ...v, eye: [v.eye[0] + ex * 0.45, v.eye[1] - ey * 0.22 * Math.min(1, v.eye[1]), v.eye[2]] };
    const c = (camera = cameraOf(v, W, H));

    // One scene's words at a time: the last ones lose focus as the camera sets off, the next find it while it is still
    // gliding in, the great word first. They never travel.
    const live = new Set<HTMLElement>();
    if (landed !== at.shot) landed = still || film!.done > 0.28 || (opened && at.shot === 'top') ? at.shot : null;
    rising = false;
    for (const s of shots) {
      const goal = s.id === landed ? 1 : 0, was = shown.get(s.id) ?? goal;
      const o = still ? goal : clamp(goal ? was + dt / 0.65 : was - dt / 0.35);
      if (o !== goal) rising = true;
      shown.set(s.id, o);
      for (const p of s.panes) {
        const late = p.classList.contains('pane--front') ? 0.25 : 0, up = step(goal ? late : 0, goal ? late + 0.75 : 1, o);
        const text = up.toFixed(3), seen = up < 0.004 ? 'hidden' : 'visible';
        if (p.style.opacity !== text) p.style.opacity = text;
        if (p.style.visibility !== seen) p.style.visibility = seen;
        if (focus) { const f = up > 0.99 || up < 0.004 ? '' : `blur(${((1 - up) * 9).toFixed(1)}px)`; if (p.style.filter !== f) p.style.filter = f; }
        if (up >= 0.004) live.add(p);
      }
    }
    if (opened && film!.done >= 1) opened = false;
    if (shown.get(at.shot) !== 1) upAt = 0; else upAt ||= performance.now();
    if (queued && ready()) { const { by, at: when } = queued; queued = null; if (now - when < 1200) go(want + by); }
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
      const g = mine ? s : step(0.12 + i * 0.05, 0.68 + i * 0.05, s);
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

    const next: Scene = { shot: at.shot, six, home, palantir, dark: v.night > 0.5, live: world !== null && !world.failed };

    if (world) {
      const ok = world.draw({ view: v, width: W, height: H, time, balls, panes, wave, touch }, stoneSide);
      if (ok && root.dataset.world !== 'on') root.dataset.world = 'on';
      if (!ok) { if (world.failed) root.dataset.world = 'off'; else dirty = 4; }
    }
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
  const deaf = listenForSteps({ by: n => { if (ready()) go(want + n); else queued = { by: n, at: performance.now() }; }, end: last => go(last ? marks.length - 1 : 0) });
  travel = id => go(SHOTS.indexOf(id));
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
      cancelAnimationFrame(raf); observer.disconnect(); deaf();
      removeEventListener('resize', measure); removeEventListener('pointermove', onPointer); removeEventListener('pointerdown', onPress);
    },
  };
}

/** Takes the camera to a scene. Set by the engine when it starts. */
export let travel: (id: ShotId) => void = () => {};
