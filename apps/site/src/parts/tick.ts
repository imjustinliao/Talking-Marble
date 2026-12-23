// One clock for the whole page. Everything that moves takes its step first; then the page is drawn once, so what you see
// and the glass under it are always from the same moment.
type Step = (dt: number, now: number) => void;
const moves = new Set<Step>(), draws = new Set<Step>();
let id = 0, last = 0;
function run(now: number) {
  id = requestAnimationFrame(run);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  for (const f of moves) f(dt, now / 1000);
  for (const f of draws) f(dt, now / 1000);
}
export function onTick(step: Step, draw = false) {
  const set = draw ? draws : moves; set.add(step);
  if (!id) { last = performance.now(); id = requestAnimationFrame(run); }
  return () => { set.delete(step); if (!moves.size && !draws.size) { cancelAnimationFrame(id); id = 0; } };
}
/** Eases `from` toward `to`: `rate` is how much of the way it covers, 63 % every 1/rate seconds. */
export const ease = (from: number, to: number, rate: number, dt: number) => (Math.abs(to - from) < 1e-4 ? to : to + (from - to) * Math.exp(-rate * dt));
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** From 0 to 1, starting and ending gently. */
export const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
