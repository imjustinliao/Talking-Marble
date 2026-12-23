// Draws the page's one world. Each frame asks the pager where the visitor is, and from that place alone sets the camera,
// the light, the marbles (ordinary `<TalkingMarble>`s, stood where the picture says they are) and the words.
import { hexToRgb } from './color';
import { deviceTier } from '../perf';
import { voiceLevel } from '../simulated';
import { cameraOf, createWorld, floorAt, project, WAVE, type Ball, type Camera, type Pane } from './draw';
import { listen } from './gestures';
import { createPager } from './pager';
import { frameOf, mix, PALANTIR, poseOf, SCENES, slotOf, viewOf, type Pose, type SceneId, type View } from './views';

/** What React needs to know: the scene, whether it is night, and which marbles are worth drawing. */
export interface Scene { shot: SceneId; six: boolean; home: boolean; palantir: boolean; dark: boolean; live: boolean }
/** What React tells the stage: which of the six is yours, its state, everyone's colours, and how loud each voice is. */
export interface Cast { chosen: number; state: string; colors: string[][]; talking: number; palantirTalking: number; palantirInks: string[]; paused: boolean }

const BOX = 1.28; // the Palantir's box, in radii: room for its light
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const ease = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const STATES = ['idle', 'listening', 'thinking', 'searching', 'speaking', 'connecting', 'error'];

/** Takes the page to a scene. Set when the stage starts. */
export let travel: (id: SceneId) => void = () => {};

export function startStage(refs: { world: HTMLCanvasElement; balls: HTMLElement[]; palantir: HTMLElement }, onScene: (s: Scene) => void) {
  const world = createWorld(refs.world), root = document.documentElement;
  root.dataset.world = world ? 'loading' : 'off';
  const low = deviceTier() === 'low', stoneSide = low ? 1024 : 2048;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const pager = createPager(SCENES.length);

  let cast: Cast = { chosen: 0, state: 'idle', colors: [], talking: 0, palantirTalking: 0, palantirInks: ['#9c1203', '#ff5c08', '#ffd27a'], paused: false };
  let inks: Ball['inks'][] = [], palInks: Ball['inks'] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  let W = 0, H = 0, tall = false, short = false, base = 0, small = 0, palBase = 0, quality = low ? 0.7 : 1;
  let poses: Record<SceneId, Pose>, talk: { at: Pose; speed: Pose } | null = null;
  let words: { panes: HTMLElement[]; light: number }[] = [], glass: { el: HTMLElement; r: number; pane: HTMLElement | null }[] = [];
  let scene: Scene | null = null, camera: Camera | null = null;
  let time = 0, opening = 0, last = 0, drawn = 0, raf = 0, dirty = 4, weak = false, wasMoving = false;
  let paces: number[] = [], spent = 0;
  const wave = new Float32Array(WAVE);
  let level = 0, waveClock = 0, touch: [number, number, number] = [0, 0, 99];
  let px = 0, py = 0, ex = 0, ey = 0;

  function measure() {
    const wasTall = tall;
    W = root.clientWidth; H = innerHeight; tall = W / H < 0.9; short = tall && H < 740;
    const frames = Object.fromEntries(SCENES.map(id => [id, frameOf(id, tall, cast.state, short)])) as Record<SceneId, View>;
    poses = Object.fromEntries(SCENES.map(id => [id, poseOf(frames[id])])) as Record<SceneId, Pose>;
    if (wasTall !== tall) talk = null; // another set of pictures: stand in the new one at once
    words = SCENES.map((id, i) => ({ panes: [...document.getElementById(id)!.querySelectorAll<HTMLElement>('.pane')], light: words[i]?.light ?? -1 }));
    glass = [...document.querySelectorAll<HTMLElement>('[data-glass]')].map(el => ({ el, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, pane: el.closest('.pane') }));
    const sizeAt = (v: View, p: number[], r: number) => { const q = project(cameraOf(v, W, H), p, r, W, H); return q ? q.r * 2 : 0; };
    const near = [frames.top, frames.create, ...STATES.map(s => frameOf('talk', tall, s, short))];
    base = Math.ceil(Math.max(...near.map(v => sizeAt(v, [0, 1, 0], 1))) * 1.03);
    small = Math.ceil(sizeAt(frames.styles, slotOf(4, tall), 1) * 1.06);
    palBase = Math.ceil(sizeAt(frames.palantir, PALANTIR, PALANTIR[1]) * BOX * 1.03);
    sizeBalls();
    refs.palantir.style.width = refs.palantir.style.height = `${palBase}px`;
    fit(); dirty = 4;
  }
  function sizeBalls() {
    refs.balls.forEach((el, i) => { const s = `${i === cast.chosen ? base : small}px`; if (el.style.width !== s) el.style.width = el.style.height = s; });
  }
  /** Never more than 1.5 device pixels a CSS pixel: past that the eye gains nothing in soft light. */
  function fit() { const k = Math.min(devicePixelRatio || 1, low ? 1.25 : 1.5) * quality; world?.resize(Math.round(W * k), Math.round(H * k)); }

  /** Within `talk` the camera swings to each state's own angle, softly, bending toward a new one if the state changes on the way. */
  function swing(dt: number, atOnce: boolean) {
    const goal = poses.talk;
    if (!talk || atOnce) talk = { at: [...goal], speed: goal.map(() => 0) };
    const k = 3; // critically damped
    for (let left = Math.min(dt, 0.25); left > 0; left -= 1 / 60) {
      const h = Math.min(left, 1 / 60);
      talk.at.forEach((v, i) => { const a = k * k * (goal[i]! - v) - 2 * k * talk!.speed[i]!; talk!.speed[i]! += a * h; talk!.at[i] = v + talk!.speed[i]! * h; });
    }
    return Math.max(...talk.at.map((v, i) => Math.abs(goal[i]! - v))) > 0.004;
  }
  let swinging = false;

  /** One scene's words hand over to the next's, drifting with the page. The new ones are coming before the old are gone. */
  function speak(i: number, light: number, drift: number) {
    const w = words[i]!;
    if (light === w.light && drift === 0) return;
    w.light = light;
    for (const p of w.panes) {
      p.style.visibility = light < 0.004 ? 'hidden' : 'visible';
      p.style.opacity = light > 0.996 ? '1' : light.toFixed(3);
      p.style.transform = drift && light < 0.996 ? `translate3d(0, ${drift.toFixed(1)}px, 0)` : '';
    }
  }

  function place(el: HTMLElement, q: ReturnType<typeof project>, size: number, seen: number, grow = 1) {
    const on = q !== null && seen > 0.01 && q.r > 0.5 && q.x + q.r * 1.4 > 0 && q.x - q.r * 1.4 < W && q.y + q.r * 1.4 > 0 && q.y - q.r * 1.4 < H;
    // Its own fallback picture sets `visibility`, so an unseen marble is also made clear.
    el.style.visibility = on ? '' : 'hidden';
    if (!on) { el.style.opacity = '0'; return false; }
    el.style.transform = `translate3d(${(q.x - size / 2).toFixed(2)}px, ${(q.y - size / 2).toFixed(2)}px, 0) scale(${((q.r * 2 * grow) / size).toFixed(4)})`;
    el.style.opacity = seen > 0.995 ? '' : seen.toFixed(3);
    return true;
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const still = reduce.matches, gap = Math.min(0.25, last ? (now - last) / 1000 : 0.016);
    last = now;
    pager.step(Math.min(gap, 0.1), still); // a hiccup delays a move, and never swallows part of it
    const leaning = !cast.paused && Math.abs(px - ex) + Math.abs(py - ey) > 0.004;
    if (!cast.paused) { const k = 1 - Math.exp(-gap / 0.26); ex += (px - ex) * k; ey += (py - ey) * k; }
    const moving = pager.moving || wasMoving || leaning || swinging || opening < 1;
    wasMoving = pager.moving;
    if ((still || cast.paused) && !moving && dirty <= 0) return;
    // At rest the light drifts at 30 frames a second; a journey gets every frame.
    if (!moving && dirty <= 0 && (weak || now - drawn < 30)) return;
    const dt = Math.min(0.25, (now - (drawn || now)) / 1000);
    if (drawn) watch(now - drawn, moving);
    drawn = now; dirty--;
    const run = !still && !cast.paused;
    if (run) time += dt;

    const { from, to, t } = pager.place(), a = SCENES[from]!, b = SCENES[to]!;
    swinging = swing(dt, still);
    const stand = (id: SceneId) => (id === 'talk' ? talk!.at : poses[id]);
    const pose = mix(stand(a), stand(b), t);
    if (from !== to) pose[1]! += Math.sin(Math.PI * t) * pose[1]! * 0.07; // it draws back a little on the way
    opening = still ? 1 : Math.min(1, opening + dt / 2.2); // the first picture settles in, from a little further back
    const far = (1 - opening) ** 3;
    pose[0]! += Math.sin(time * 0.17) * 0.05 - far * 0.22; pose[1]! += Math.sin(time * 0.12) * 0.12 + far * 1.6; pose[2]! += Math.sin(time * 0.21) * 0.04 + far * 0.7;
    let v = viewOf(pose);

    const atPalantir = SCENES[pager.scene] === 'palantir';
    const goal = run ? voiceLevel(now / 1000) * (atPalantir ? cast.palantirTalking : cast.talking) : 0;
    level += (goal - level) * (1 - Math.exp(-dt * (goal > level ? 14 : 5)));
    for (waveClock += dt; waveClock > 1 / 30; waveClock -= 1 / 30) { wave.copyWithin(1, 0); wave[0] = level; }
    if (touch[2] < 9) touch = [touch[0], touch[1], touch[2] + dt];
    if (!still && !tall) v = { ...v, eye: [v.eye[0] + ex * 0.45, v.eye[1] - ey * 0.22 * Math.min(1, v.eye[1]), v.eye[2]] };
    const c = (camera = cameraOf(v, W, H));

    const way = Math.sign(to - from), drift = still ? 0 : Math.min(H * 0.09, 76);
    words.forEach((_, i) => {
      if (from === to) speak(i, i === from ? 1 : 0, 0);
      else if (i === from) speak(i, 1 - ease(0.08, 0.62, t), -way * drift * t * 1.6);
      else if (i === to) speak(i, ease(0.28, 0.8, t), way * drift * (1 - t));
      else speak(i, 0, 0);
    });

    const panes: Pane[] = [];
    for (const g of glass) {
      const s = g.pane ? (g.pane.style.visibility === 'hidden' ? 0 : Number(g.pane.style.opacity || 1)) : 1;
      if (s < 0.01) continue;
      const r = g.el.getBoundingClientRect();
      if (r.width && r.bottom > 0 && r.top < H) panes.push({ x: r.left, y: r.top, w: r.width, h: r.height, r: g.r, s });
    }

    // The marbles: yours goes from home to its place among the six and back; the others rise around it.
    const s = clamp(v.spread), balls: Ball[] = [];
    let six = false, home = false;
    for (const i of [cast.chosen, ...refs.balls.map((_, i) => i).filter(i => i !== cast.chosen)]) {
      const mine = i === cast.chosen, slot = slotOf(i, tall), g = mine ? s : ease(0.12 + i * 0.05, 0.68 + i * 0.05, s);
      const ball: Ball = mine ? { x: slot[0] * g, y: 1, z: slot[2] * g, r: 1, inks: inks[i] ?? palInks, clear: 1 }
        : { x: slot[0], y: Math.max(g, 0.001), z: slot[2], r: g, inks: inks[i] ?? palInks, clear: 1 };
      balls.push(ball);
      const q = ball.r > 0.02 ? project(c, [ball.x, ball.y, ball.z], ball.r, W, H) : null;
      const shown = place(refs.balls[i]!, q, mine ? base : small, q ? Math.exp(-Math.pow(Math.max(0, q.d - 24) * 0.05, 2)) * (1 - ease(0.45, 0.8, v.night)) : 0);
      if (mine) home = shown; else six ||= shown;
    }
    const pq = project(c, PALANTIR, PALANTIR[1], W, H);
    const palantir = place(refs.palantir, pq, palBase, pq ? ease(0.25, 0.75, v.night) : 0, BOX);
    balls.push({ x: PALANTIR[0], y: PALANTIR[1], z: PALANTIR[2], r: PALANTIR[1], inks: palInks, clear: 0 });

    if (world) {
      const ok = world.draw({ view: v, width: W, height: H, time, balls, panes, wave, touch }, stoneSide);
      if (ok && root.dataset.world !== 'on') root.dataset.world = 'on';
      if (!ok) { if (world.failed) root.dataset.world = 'off'; else dirty = 4; }
    }
    const next: Scene = { shot: SCENES[pager.scene]!, six, home, palantir, dark: v.night > 0.5, live: world !== null && !world.failed };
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
    if (!camera || reduce.matches || (e.target as Element).closest?.('a, input, button:not(.ball), [data-glass], [role="dialog"]')) return;
    const at = floorAt(camera, e.clientX, e.clientY, W, H);
    if (at) touch = [at[0], at[1], 0];
  };
  const deaf = listen(pager, SCENES.length);
  travel = id => pager.go(SCENES.indexOf(id));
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
      poses.talk = poseOf(frameOf('talk', tall, next.state, short));
      sizeBalls(); dirty = Math.max(dirty, 2);
    },
    dispose() {
      cancelAnimationFrame(raf); observer.disconnect(); deaf();
      removeEventListener('resize', measure); removeEventListener('pointermove', onPointer); removeEventListener('pointerdown', onPress);
    },
  };
}
