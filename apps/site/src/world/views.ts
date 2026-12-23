// The pictures: where the camera stands, what it looks at and what the light is doing in each scene.
// Units: the marble's radius is 1 and it rests on the floor at the origin. The scenes are one day: morning at the
// start, noon over the six, a low gold sun over your own, a rose evening, and night for the Palantir.

type V3 = [number, number, number];
export interface View {
  eye: V3; at: V3; fov: number;
  /** Where the picture's centre sits, as a share of the half width (right) and half height (down). */
  shift: [number, number];
  /** 0–1: the six marbles laid out on the stone; how strongly the veins answer; 0 home, 1 the Palantir's voice. */
  spread: number; veins: number; source: number;
  sun: V3; sunC: V3; sky: V3; haze: V3; shade: V3; night: number;
}

const LIGHT = {
  morning: { sun: [-0.5, 0.42, -0.62], sunC: [1.42, 1.14, 0.86], sky: [0.36, 0.52, 0.76], haze: [0.95, 0.81, 0.69], shade: [0.33, 0.4, 0.52], night: 0 },
  day: { sun: [-0.6, 0.5, -0.42], sunC: [1.3, 1.1, 0.88], sky: [0.34, 0.53, 0.8], haze: [0.86, 0.84, 0.82], shade: [0.35, 0.42, 0.53], night: 0 },
  noon: { sun: [-0.56, 0.62, -0.46], sunC: [0.98, 0.9, 0.78], sky: [0.44, 0.6, 0.8], haze: [0.84, 0.84, 0.84], shade: [0.31, 0.36, 0.45], night: 0 },
  gold: { sun: [-0.55, 0.32, -0.72], sunC: [1.32, 0.84, 0.5], sky: [0.42, 0.43, 0.58], haze: [0.97, 0.76, 0.58], shade: [0.37, 0.36, 0.43], night: 0 },
  night: { sun: [0.5, 0.42, -0.62], sunC: [0.1, 0.13, 0.2], sky: [0.006, 0.009, 0.018], haze: [0.03, 0.036, 0.055], shade: [0.028, 0.034, 0.05], night: 1 },
  evening: { sun: [0.62, 0.36, -0.6], sunC: [1.18, 0.86, 0.76], sky: [0.47, 0.5, 0.72], haze: [0.97, 0.84, 0.82], shade: [0.41, 0.41, 0.5], night: 0 },
} satisfies Record<string, Pick<View, 'sun' | 'sunC' | 'sky' | 'haze' | 'shade' | 'night'>>;

/** Where the Palantir rests, and its size. */
export const PALANTIR: V3 = [24, 1.35, -15];
/** The six, laid out on the floor: by columns (3 × 2 wide, 2 × 3 tall). */
export const slotOf = (i: number, tall: boolean): V3 => {
  const cols = tall ? 2 : 3, rows = tall ? 3 : 2, gx = tall ? 3.1 : 3.7, gz = tall ? 3.5 : 3.5;
  return [((i % cols) - (cols - 1) / 2) * gx, 1, (Math.floor(i / cols) - (rows - 1) / 2) * gz + 0.2];
};
/** The standing stones: centre x and z, half width, half depth, height, turn. */
export const STONES: [number, number, number, number, number, number][] = [
  [-12.5, -11, 1.9, 0.42, 10, 0.42],
  [-4.6, -16, 2.1, 0.5, 13, 0.16],
  [7.6, -13, 1.9, 0.45, 7.4, -0.3],
  [12.8, -24, 2.6, 0.6, 12, -0.5],
  [30.5, -23, 1.8, 0.5, 10, -0.5],
  [19.5, -25, 2.0, 0.5, 8, 0.35],
];

const around = (deg: number, dist: number, y: number, at: V3 = [0, 1, 0]): V3 => {
  const a = (deg * Math.PI) / 180;
  return [at[0] + Math.sin(a) * dist, y, at[2] + Math.cos(a) * dist];
};
const view = (light: keyof typeof LIGHT, eye: V3, shift: [number, number], v: Partial<View> = {}): View =>
  ({ eye, shift, at: [0, 1, 0], fov: 27, spread: 0, veins: 1, source: 0, ...(LIGHT[light] as Pick<View, 'sun' | 'sunC' | 'sky' | 'haze' | 'shade' | 'night'>), ...v });

export type SceneId = 'top' | 'talk' | 'styles' | 'create' | 'guide' | 'palantir';
export const SCENES: SceneId[] = ['top', 'talk', 'styles', 'create', 'guide', 'palantir'];
/** In `talk` the camera takes its own angle on each state: [round the marble in degrees, distance, height]. */
const ANGLE: Record<string, [number, number, number]> = {
  idle: [-10, 8.6, 1.6], listening: [-32, 6.7, 1.5], thinking: [10, 6.2, 5.4], searching: [38, 11, 2.6], speaking: [2, 7, 0.6], connecting: [-52, 9, 3.4], error: [22, 7.6, 1.3],
};
/** `tall` is a phone held upright: the marble above, the words below. `short`: one with little room above them. */
export function frameOf(scene: SceneId, tall: boolean, state: string, short = false): View {
  const v = pictureOf(scene, tall, state);
  if (!short || scene === 'top' || scene === 'styles') return v;
  const back = scene === 'palantir' ? 1.42 : 1.2, up = scene === 'palantir' ? 0.16 : 0.06;
  return { ...v, eye: [v.at[0] + (v.eye[0] - v.at[0]) * back, v.eye[1] * 1.1, v.at[2] + (v.eye[2] - v.at[2]) * back], shift: [0, v.shift[1] - up] };
}
function pictureOf(scene: SceneId, tall: boolean, state: string): View {
  const P = PALANTIR, [deg, dist, y] = ANGLE[state] ?? ANGLE.idle!, t = { fov: 30 };
  if (tall) switch (scene) {
    case 'top': return view('morning', [0, 1.6, 13], [0, -0.14], t);
    case 'talk': return view('day', around(deg, dist * 1.5, y * 1.35), [0, -0.3], t);
    case 'styles': return view('noon', [0, 23.7, 8.7], [0, 0.07], { at: [0, 0.4, 0], fov: 33, spread: 1, veins: 0.5 });
    case 'create': return view('gold', around(-14, 9.6, 2.1), [0, -0.2], t);
    case 'guide': return view('evening', around(24, 16, 2.4), [0, -0.6], t);
    case 'palantir': return view('night', around(10, 14.6, 1.8, P), [0, -0.32], { ...t, at: P, source: 1 });
  }
  switch (scene) {
    case 'top': return view('morning', [0.2, 1.42, 9.2], [0, 0.02], { at: [0, 1.02, 0] });
    case 'talk': return view('day', around(deg, dist, y), [0.43, 0.02]);
    case 'styles': return view('noon', [0, 14.4, 7.2], [0, 0.13], { at: [0, 0.4, 0], fov: 32, spread: 1, veins: 0.55 });
    case 'create': return view('gold', around(-19, 7, 1.8), [-0.44, 0.02]);
    case 'guide': return view('evening', around(27, 7.6, 1.8), [0.48, 0.02]);
    case 'palantir': return view('night', around(12, 9.3, 1.75, P), [0.45, 0], { at: P, source: 1 });
  }
}

/** A view as a flat list, to be mixed. The eye is an angle, distance and height around what it looks at, so moves are arcs. */
export type Pose = number[];
export const poseOf = (v: View): Pose => {
  const x = v.eye[0] - v.at[0], z = v.eye[2] - v.at[2];
  return [Math.atan2(x, z), Math.hypot(x, z), v.eye[1], ...v.at, v.fov, ...v.shift, v.spread, v.veins, v.source, v.night, ...v.sun, ...v.sunC, ...v.sky, ...v.haze, ...v.shade];
};
export const viewOf = (p: Pose): View => {
  const three = (i: number) => [p[i]!, p[i + 1]!, p[i + 2]!] as V3, at = three(3);
  return {
    eye: [at[0] + Math.sin(p[0]!) * p[1]!, p[2]!, at[2] + Math.cos(p[0]!) * p[1]!], at, fov: p[6]!, shift: [p[7]!, p[8]!],
    spread: p[9]!, veins: p[10]!, source: p[11]!, night: p[12]!, sun: three(13), sunC: three(16), sky: three(19), haze: three(22), shade: three(25),
  };
};
export const mix = (a: Pose, b: Pose, t: number): Pose => a.map((v, i) => v + (b[i]! - v) * t);
