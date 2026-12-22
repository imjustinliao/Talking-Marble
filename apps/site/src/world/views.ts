// The path: where the camera stands, what it looks at and what the light is doing, at each stop on the page.
// Units: the marble's radius is 1 and it rests on the floor at the origin. The day runs with the scroll: morning at the
// top, noon over the six, a low gold sun over your own, night for the Palantir, then a new dawn.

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
  dawn: { sun: [0.62, 0.36, -0.6], sunC: [1.18, 0.86, 0.76], sky: [0.47, 0.5, 0.72], haze: [0.97, 0.84, 0.82], shade: [0.41, 0.41, 0.5], night: 0 },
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
type Stop = { shot: string; /** 0–1 along the shot's hold */ at: number; view: View };
const view = (light: keyof typeof LIGHT, v: Partial<View> & Pick<View, 'eye' | 'at' | 'fov' | 'shift'>): View =>
  ({ spread: 0, veins: 1, source: 0, ...(LIGHT[light] as Pick<View, 'sun' | 'sunC' | 'sky' | 'haze' | 'shade' | 'night'>), ...v });

/** Every stop, top to bottom. `tall` is a phone held upright: the marble above, the words below. */
export function stopsFor(tall: boolean): Stop[] {
  const P = PALANTIR;
  if (tall) return [
    { shot: 'top', at: 0, view: view('morning', { eye: [0, 1.5, 13.4], at: [0, 1, 0], fov: 30, shift: [0, -0.14] }) },
    { shot: 'top', at: 1, view: view('morning', { eye: [0, 1.7, 12.6], at: [0, 1, 0], fov: 30, shift: [0, -0.15] }) },
    ...[-24, 14, 44, 8].flatMap((deg, i) => [0.06, 0.2].map(o => ({
      shot: 'speak', at: i * 0.25 + o, view: view('day', { eye: around(deg, 11 - (i === 3 ? 0.8 : 0), 2.1 + i * 0.3), at: [0, 1, 0], fov: 30, shift: [0, -0.3] }),
    }))),
    { shot: 'styles', at: 0, view: view('noon', { eye: [0, 24, 9], at: [0, 0.4, 0], fov: 33, shift: [0, 0.07], spread: 1, veins: 0.5 }) },
    { shot: 'styles', at: 1, view: view('noon', { eye: [0, 23.4, 8.4], at: [0, 0.4, 0], fov: 33, shift: [0, 0.07], spread: 1, veins: 0.5 }) },
    { shot: 'make', at: 0, view: view('gold', { eye: around(-18, 15, 2.6), at: [0, 1, 0], fov: 30, shift: [0, -0.65] }) },
    { shot: 'make', at: 1, view: view('gold', { eye: around(-10, 14.6, 2.4), at: [0, 1, 0], fov: 30, shift: [0, -0.65] }) },
    { shot: 'palantir', at: 0, view: view('night', { eye: around(16, 16.4, 1.9, P), at: P, fov: 30, shift: [0, -0.38], source: 1 }) },
    { shot: 'palantir', at: 1, view: view('night', { eye: around(4, 14.6, 1.7, P), at: P, fov: 30, shift: [0, -0.38], source: 1 }) },
    { shot: 'guide', at: 0, view: view('dawn', { eye: around(26, 22, 2.8), at: [0, 1, 0], fov: 30, shift: [0, -0.79] }) },
    { shot: 'guide', at: 1, view: view('dawn', { eye: around(22, 22, 2.6), at: [0, 1, 0], fov: 30, shift: [0, -0.79] }) },
  ];
  return [
    { shot: 'top', at: 0, view: view('morning', { eye: [0, 1.35, 9.6], at: [0, 1.02, 0], fov: 27, shift: [0, 0.02] }) },
    { shot: 'top', at: 1, view: view('morning', { eye: [0.4, 1.5, 8.9], at: [0, 1.02, 0], fov: 27, shift: [0, 0.02] }) },
    ...[-30, 12, 46, 6].flatMap((deg, i) => [0.06, 0.2].map((o, j) => ({
      shot: 'speak', at: i * 0.25 + o, view: view('day', { eye: around(deg + j * 4, [7.6, 7, 7.8, 6.6][i]!, [1.7, 2.7, 3.6, 1.5][i]!), at: [0, 1, 0], fov: 27, shift: [0.45, 0] }),
    }))),
    { shot: 'styles', at: 0, view: view('noon', { eye: [0.6, 16.4, 9.4], at: [0, 0.4, 0], fov: 32, shift: [0, 0.16], spread: 1, veins: 0.55 }) },
    { shot: 'styles', at: 1, view: view('noon', { eye: [-0.6, 15.8, 8.6], at: [0, 0.4, 0], fov: 32, shift: [0, 0.16], spread: 1, veins: 0.55 }) },
    { shot: 'make', at: 0, view: view('gold', { eye: around(-24, 7.8, 2.0), at: [0, 1, 0], fov: 27, shift: [-0.42, 0.02] }) },
    { shot: 'make', at: 1, view: view('gold', { eye: around(-14, 7.4, 1.8), at: [0, 1, 0], fov: 27, shift: [-0.42, 0.02] }) },
    { shot: 'palantir', at: 0, view: view('night', { eye: around(20, 10, 1.9, P), at: P, fov: 27, shift: [0.45, 0], source: 1 }) },
    { shot: 'palantir', at: 1, view: view('night', { eye: around(4, 8.6, 1.6, P), at: P, fov: 27, shift: [0.45, 0], source: 1 }) },
    { shot: 'guide', at: 0, view: view('dawn', { eye: around(30, 11.5, 2.2), at: [0, 1, 0], fov: 27, shift: [0.5, 0.04] }) },
    { shot: 'guide', at: 1, view: view('dawn', { eye: around(24, 11, 2.0), at: [0, 1, 0], fov: 27, shift: [0.5, 0.04] }) },
  ];
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: readonly number[], b: readonly number[], t: number): V3 => [mix(a[0]!, b[0]!, t), mix(a[1]!, b[1]!, t), mix(a[2]!, b[2]!, t)];
export function between(a: View, b: View, t: number): View {
  if (t <= 0) return a;
  if (t >= 1) return b;
  // The light turns a little ahead of the camera into the night, and a little behind it out: no grey middle.
  return {
    eye: mix3(a.eye, b.eye, t), at: mix3(a.at, b.at, t), fov: mix(a.fov, b.fov, t),
    shift: [mix(a.shift[0], b.shift[0], t), mix(a.shift[1], b.shift[1], t)],
    spread: mix(a.spread, b.spread, t), veins: mix(a.veins, b.veins, t), source: mix(a.source, b.source, t),
    sun: mix3(a.sun, b.sun, t), sunC: mix3(a.sunC, b.sunC, t), sky: mix3(a.sky, b.sky, t), haze: mix3(a.haze, b.haze, t),
    shade: mix3(a.shade, b.shade, t), night: mix(a.night, b.night, t),
  };
}
