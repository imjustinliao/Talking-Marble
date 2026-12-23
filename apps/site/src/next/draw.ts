// How every scale on the site is drawn, straight or round: fine ticks that swell where the marble is, like a ruler
// under a lens, and breathe a little with the voice.
export const SWELL = 13;
/** How long a tick is, `d` px along the scale from the marble. */
export const tick = (d: number, major: boolean, voice: number) => (major ? 9 : 5) + SWELL * Math.exp(-((d / 34) ** 2)) * (0.8 + voice * 0.7);
export const strong = (d: number, major: boolean) => (major ? 0.62 : 0.34) + 0.6 * Math.exp(-((d / 40) ** 2));

/** Sizes a canvas to its box, and hands back a pen in CSS pixels. */
export function pen(canvas: HTMLCanvasElement, w: number, h: number) {
  const k = Math.min(devicePixelRatio || 1, 3), W = Math.round(w * k), H = Math.round(h * k), g = canvas.getContext('2d')!;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); return g;
}
