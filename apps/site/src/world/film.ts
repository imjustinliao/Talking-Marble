// The film camera. The scroll only chooses the scene; the camera then makes one move there in its own time, starting
// and stopping softly however fast the page was scrolled. Changing the destination on the way bends the same move
// (place, speed and acceleration all carry over), so there is never a cut, a jerk or a race through the scenes between.
import type { View } from './views';

/** A view as a flat list. The eye is kept as an angle, distance and height around what it looks at, so moves are arcs. */
export type Pose = number[];
export function poseOf(v: View): Pose {
  const x = v.eye[0] - v.at[0], z = v.eye[2] - v.at[2];
  return [Math.atan2(x, z), Math.hypot(x, z), v.eye[1], ...v.at, v.fov, ...v.shift, v.spread, v.veins, v.source, v.night, ...v.sun, ...v.sunC, ...v.sky, ...v.haze, ...v.shade];
}
export function viewOf(p: Pose): View {
  const three = (i: number) => [p[i]!, p[i + 1]!, p[i + 2]!] as [number, number, number];
  const share = (i: number) => Math.min(1, Math.max(0, p[i]!));
  const light = (i: number) => three(i).map(n => Math.max(0, n)) as [number, number, number];
  const at = three(3);
  return {
    eye: [at[0] + Math.sin(p[0]!) * p[1]!, p[2]!, at[2] + Math.cos(p[0]!) * p[1]!], at, fov: p[6]!, shift: [p[7]!, p[8]!],
    spread: share(9), veins: share(10), source: share(11), night: share(12),
    sun: three(13), sunC: light(16), sky: light(19), haze: light(22), shade: light(25),
  };
}

/** Seconds for a move: a turn of the head takes about two, a crossing to the far side of the room nearly three. */
export function lengthOf(a: Pose, b: Pose) {
  const by = (i: number, full: number) => Math.abs(a[i]! - b[i]!) / full;
  const far = Math.max(by(0, 1), by(1, 8), by(2, 14), Math.hypot(a[3]! - b[3]!, a[5]! - b[5]!) / 24, by(7, 1));
  return 1.7 + 1.1 * Math.min(1, far);
}

export function createFilm(start: Pose) {
  let from = start, speed = start.map(() => 0), push = start.map(() => 0), to = start, t = 1, T = 1;
  /** The one curve with the least jerk that leaves as it is moving now and arrives at rest: place, speed, acceleration. */
  const read = (s: number) => {
    const place: Pose = [], v: number[] = [], a: number[] = [], s2 = s * s, s3 = s2 * s;
    for (let i = 0; i < from.length; i++) {
      const d = to[i]! - from[i]!, vT = speed[i]! * T, aT = push[i]! * T * T;
      const c3 = 10 * d - 6 * vT - 1.5 * aT, c4 = -15 * d + 8 * vT + 1.5 * aT, c5 = 6 * d - 3 * vT - 0.5 * aT;
      place.push(from[i]! + vT * s + (aT / 2) * s2 + c3 * s3 + c4 * s3 * s + c5 * s3 * s2);
      v.push((vT + aT * s + 3 * c3 * s2 + 4 * c4 * s3 + 5 * c5 * s2 * s2) / T);
      a.push((aT + 6 * c3 * s + 12 * c4 * s2 + 20 * c5 * s3) / (T * T));
    }
    return { place, v, a };
  };
  return {
    /** Heads somewhere new from wherever it is. */
    go(next: Pose, seconds?: number) {
      const now = read(t);
      from = now.place; speed = now.v; push = now.a; to = next; t = 0; T = seconds ?? lengthOf(from, next);
    },
    /** Stands there at once: the first picture, a turned phone, reduced motion. */
    cut(next: Pose) { from = to = next; speed = next.map(() => 0); push = speed; t = 1; },
    step(dt: number): Pose { if (t < 1) t = Math.min(1, t + dt / T); return t < 1 ? read(t).place : to; },
    /** 0 as it leaves, 1 once it stands there. */
    get done() { return t; },
  };
}
