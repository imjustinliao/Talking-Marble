// Where the visitor is. Everything on the screen (camera, light, marbles, words) is drawn from this one place: "this far
// from scene `from` to scene `to`". A gesture can move it to the next scene and no further, and nothing is ever kept for
// later, so no scroll, however hard or long, can pass a scene by (F-130). No DOM in here: tests drive it directly.

export interface Place { from: number; to: number; /** 0 at `from`, 1 at `to`. */ t: number }

const STEP = 1.2, FAR = 1.7; // seconds to the next scene, and straight to one further away
const STAY = 0.6; // seconds a scene is shown before a scroll that has not stopped may leave it
const MEANT = 12; // px of wheel before it counts
const QUIET = 0.13; // seconds without a wheel event that end a gesture
const LULL = 0.5; // but a flick that was dying away may only have stuttered: this long, unless it comes back stronger

export function createPager(count: number, first = 0) {
  let from = first, to = first, t = 0;
  // A move is a quintic from where it starts, at the speed it already has, to a soft stop.
  let move: { t0: number; v0: number; end: 0 | 1; took: number; for: number } | null = null;
  // A finger: what it holds, where the page was when it was caught, and how far that has carried.
  let held = false, caught = 0, almost = false, base = 0;
  let clock = 0, came = -9, then: number | null = null;
  // The wheel: what this gesture has added up to, whether it has had its one scene, and its last second.
  let sum = 0, spent = false, heard = -9, trail: { at: number; size: number; pace: number }[] = [];

  const start = (end: 0 | 1, seconds: number, v0 = 0) => { move = { t0: t, v0, end, took: 0, for: seconds }; };
  const arrive = () => { from = to = t >= 0.5 ? to : from; t = 0; move = null; came = clock; if (then !== null) { const n = then; then = null; go(n); } };
  function go(n: number) {
    if (n < 0 || n >= count) return;
    if (move || held) { then = n; return; } // pressed on the way: next, straight from there
    if (n === from) return;
    to = n; t = 0;
    start(1, Math.abs(n - from) > 1 ? FAR : STEP);
  }
  /** Whether the wheel is still being turned: its turns are not dying away, as the tail of a flick always does. */
  function driven() {
    const mean = (a: number, b: number) => { const s = trail.filter(e => heard - e.at >= a && heard - e.at < b); return s.length < 2 ? 0 : s.reduce((n, e) => n + e.pace, 0) / s.length; };
    const now = mean(0, 0.5), before = mean(0.5, 1);
    return now > 6 && before > 0 && now > before * 0.8;
  }
  /** Whether the last turns were the tail of a flick. A wheel's notches are all alike; a tail's turns get smaller. */
  function dying() {
    if (trail.length < 4 || trail.every(e => e.size === trail[0]!.size)) return false;
    const half = trail.length >> 1, mean = (s: typeof trail) => s.reduce((n, e) => n + e.pace, 0) / s.length;
    return mean(trail.slice(half)) < mean(trail.slice(0, half)) * 0.8;
  }

  return {
    /** Moves the clock on, and the page with it. `at once`: no travel (reduced motion). */
    step(dt: number, atOnce = false) {
      clock += dt;
      if (!move) return;
      if (atOnce) { t = move.end; arrive(); return; }
      move.took += dt;
      const s = Math.min(1, move.took / move.for), d = move.end - move.t0, v = move.v0 * move.for;
      // p(0) = t0, p'(0) = v, p(1) = end, and at rest at both the ends that matter.
      const p = move.t0 + v * s + (10 * d - 6 * v) * s ** 3 + (-15 * d + 8 * v) * s ** 4 + (6 * d - 3 * v) * s ** 5;
      t = Math.min(1, Math.max(0, p));
      if (s >= 1) { t = move.end; arrive(); }
    },
    place: (): Place => ({ from, to, t }),
    /** The scene the page is in or committed to. */
    get scene() { return move?.end === 1 ? to : from; },
    get moving() { return move !== null || held; },
    go,
    by(n: 1 | -1) { if (!move && !held) go(from + n); },
    /** `at`: when the hand did it, in seconds. A busy computer tells late, and may tell many turns as one. */
    wheel(delta: number, at = clock) {
      const gap = Math.max(0, at - heard), size = Math.abs(delta), pace = size / Math.max(1, gap * 60); // px a frame, however many turns came as one
      const stronger = pace > 6 && pace > 1.5 * Math.max(...trail.map(e => e.pace));
      const fresh = stronger || (gap > QUIET && !(gap < LULL && dying()));
      heard = at;
      if (fresh) { sum = 0; spent = false; trail = []; }
      trail.push({ at, size, pace });
      while (at - trail[0]!.at > 1) trail.shift();
      if (move || held || clock - came < STAY) { spent = true; sum = 0; return; } // the page has not finished with the last one
      if (spent && !driven()) return;
      sum = spent ? Math.sign(delta) * MEANT : sum + delta;
      if (Math.abs(sum) < MEANT) return;
      spent = true;
      this.by(sum > 0 ? 1 : -1);
      sum = 0; trail = [];
    },
    /** A finger comes down. It can catch the page on its way to the next scene; false if the page is on a longer way. */
    grab() {
      if (move && Math.abs(to - from) !== 1) return false;
      base = 0;
      caught = move ? t * (to - from) : 0;
      almost = t > 0.85; // as good as there: this gesture may go on to the next
      if (move) held = true;
      move = null;
      return true;
    },
    /** The page follows the finger, up to the next scene. `share`: of the way there since it came down, + to go on. */
    drag(share: number) {
      const way = to - from;
      if (caught && (caught + share) * way >= 1 && almost) { from = to; base = caught - way; caught = 0; } // there: on from here
      if (caught) { t = Math.min(0.98, Math.max(0, (caught + share) * way)); return; }
      const p = base + share;
      const n = from + Math.sign(p);
      held = n >= 0 && n < count && p !== 0;
      to = held ? n : from;
      t = held ? Math.min(0.92, Math.abs(p)) : 0;
    },
    /** Lets go, `speed` in shares a second: on to the next scene if it was meant, else back. */
    release(speed: number) {
      if (!held) return;
      held = false;
      const way = Math.sign(to - from), along = speed * way;
      const on = along > 0.35 || (t > 0.22 && along > -0.35);
      start(on ? 1 : 0, on ? 0.45 + 0.6 * (1 - t) : 0.3 + 0.4 * t, Math.min(2, Math.max(-2, along)));
    },
  };
}
export type Pager = ReturnType<typeof createPager>;
