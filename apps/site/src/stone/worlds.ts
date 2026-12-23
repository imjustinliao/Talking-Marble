// The colour of the whole page, made from a marble's own four colours. Worked out in OKLCH, where the same lightness
// looks equally light in every hue, so white words read as well over orange as over blue.
export type Rgb = [number, number, number]; // linear light, 0–1
/** What the stone is cut from: its body (deep, mid, second), the light behind it, its veins, and three inks for the buttons. */
export interface World { deep: Rgb; mid: Rgb; second: Rgb; glow: Rgb; vein: Rgb; inks: [Rgb, Rgb, Rgb] }
export type Lch = [l: number, c: number, h: number];

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toSrgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function linear(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [toLinear((n >> 16) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
}
export function toLch([r, g, b]: Rgb): Lch {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180) / Math.PI];
}
export function raw([L, c, h]: Lch): Rgb {
  const A = c * Math.cos((h * Math.PI) / 180), B = c * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
/** To light a screen can show: colour gives way before lightness does. */
export function fromLch([L, c, h]: Lch): Rgb {
  let out = raw([L, c, h]);
  for (let i = 0; i < 12 && out.some(v => v < -0.001 || v > 1.001); i++) { c *= 0.88; out = raw([L, c, h]); }
  return out.map(v => clamp(v)) as Rgb;
}
export const toHex = (c: Rgb) => `#${c.map(v => Math.round(clamp(toSrgb(v)) * 255).toString(16).padStart(2, '0')).join('')}`;
export const hexToLch = (hex: string) => toLch(linear(hex));
export const lchToHex = (lch: Lch) => toHex(fromLch(lch));

/**
 * A marble's world. The stone takes the marble's deepest pigment, a neighbour of it and nothing else, so it never turns
 * muddy; the light behind it is the marble's warmest one. That is what makes the marble itself stand out: a pink and gold
 * pearl glows on sea green, an orange ember on wine red (Itten's contrast of hue and of light and dark).
 */
export function worldOf(colors: readonly string[]): World {
  const [ground, a, b, c] = colors.map(hexToLch) as [Lch, Lch, Lch, Lch];
  const body = b[1] > 0.05 ? b : a, plain = body[1] < 0.02;
  // A marble with no colour yet lies in quicksilver, faintly violet, with white light on it.
  const hue = plain ? 285 : body[2], most = plain ? 0.26 : Math.min(1, body[1] / 0.09), at = (l: number, chroma: number, h = hue): Rgb => fromLch([l, chroma * most, h]);
  // The light on it is whichever other pigment is further from it round the colour wheel.
  const away = (x: Lch) => (x[1] < 0.02 ? 0 : Math.abs(((((x[2] - hue) % 360) + 540) % 360) - 180));
  const light = away(a) > away(c) + 20 ? a : c, side = ((((light[2] - hue) % 360) + 540) % 360) - 180 < 0 ? -1 : 1;
  const ink = ([l, chroma, h]: Lch, least: number): Rgb => fromLch([Math.max(least, Math.min(0.9, l)), Math.min(0.19, chroma), h]);
  return {
    deep: at(0.3, 0.09), mid: at(0.5, 0.135), second: at(0.43, 0.14, hue + side * 24),
    glow: plain ? fromLch([0.88, 0.03, 60]) : fromLch([0.76, Math.min(0.16, light[1]), light[2]]), vein: fromLch([0.94, Math.min(0.03, ground[1]), ground[2]]),
    inks: [ink(a, 0.72), ink(b, 0.78), ink(c, 0.82)],
  };
}
/** The Palantir's: black crystal with fire a long way down. */
export const NIGHT: World = {
  deep: linear('#0d0e16'), mid: linear('#1d1c2c'), second: linear('#2b1a1e'), glow: linear('#b4430f'), vein: linear('#8f8aa6'),
  inks: [linear('#ffb27a'), linear('#e9dfd6'), linear('#ffd9a0')],
};
