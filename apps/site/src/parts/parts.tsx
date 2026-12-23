// The six parts everything is made of, after Greek geometry: a point, a line, a circle, a slab, a frame, a flute.
// One rule: the small marble (the point) rolls to whatever is chosen. Nothing else ever means "chosen".
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { calm, ease, onTick } from './tick';
import { voiceLevel } from '../simulated';
import { hexToLch, lchToHex, raw, type Lch } from './color';
import type { PaletteName } from 'talking-marble';
import { BUILT_INS, colorsOf, paletteLabel, type Colors } from '../palettes';
import { pen, strong, tick } from './draw';

export interface Option<T extends string> { value: T; label: string }
const press = (e: PointerEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--x', `${e.clientX - b.left}px`); e.currentTarget.style.setProperty('--y', `${e.clientY - b.top}px`); };
/** Arrow keys in a group of choices. */
function arrows<T extends string>(options: readonly Option<T>[], value: T, onPick: (v: T) => void) {
  return (e: KeyboardEvent<HTMLElement>) => {
    const way = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!way) return;
    e.preventDefault(); const n = options[(options.findIndex(o => o.value === value) + way + options.length) % options.length]!; onPick(n.value);
    e.currentTarget.querySelector<HTMLElement>(`[data-value="${n.value}"]`)?.focus();
  };
}

/** The point: a marble in miniature. Without colours of its own it wears the page's. */
export function Bead({ colors, className = '' }: { colors?: readonly string[]; className?: string }) {
  return <i className={`bead ${className}`} aria-hidden="true" style={colors && ({ '--p0': colors[0], '--p1': colors[1], '--p2': colors[2], '--p3': colors[3] } as CSSProperties)} />;
}

interface Act { children: ReactNode; onClick?: () => void; href?: string; label?: string }
function act(kind: string, { children, onClick, href, label }: Act) {
  const props = { className: kind, onPointerEnter: press, onPointerDown: press, 'aria-label': label };
  return href ? <a {...props} href={href}><span>{children}</span></a> : <button {...props} type="button" onClick={onClick}><span>{children}</span></button>;
}
/** The slab: cut stone, for the one thing to do. Under a hand, colour runs through its veins. */
export const Slab = (p: Act) => act('slab', p);
/** The frame: four corner marks, for the other thing to do. Under a hand, the lines meet. */
export const Frame = (p: Act) => act('frame', p);

/** A small window: the dial turns under the thumb, and what stood beside it stands below. */
export function useSmall() {
  const q = '(max-width: 38rem), (max-width: 52rem) and (min-height: 34.01rem)', [on, set] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return on;
}
/** Until it is touched, a dial goes through its choices by itself: that is how you see that it turns. */
export function useTour(on: boolean, order: readonly string[], value: string, go: (next: string) => void, ms: number) {
  const next = useRef(go); next.current = go;
  useEffect(() => { if (!on || calm()) return; const t = setTimeout(() => next.current(order[(order.indexOf(value) + 1) % order.length]!), ms); return () => clearTimeout(t); }, [on, value, ms]);
}
/** Copies, and says so for a moment. */
export function useCopy() {
  const [done, setDone] = useState(''), t = useRef(0);
  return { done, copy: async (id: string, text: string) => { try { await navigator.clipboard.writeText(text); } catch { return; } setDone(id); clearTimeout(t.current); t.current = window.setTimeout(() => setDone(''), 1800); } };
}

/** The line, with words on it: for two or three choices. */
export function Words<T extends string>({ label, options, value, onPick }: { label: string; options: readonly Option<T>[]; value: T; onPick: (v: T) => void }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const place = () => { const on = box.current?.querySelector<HTMLElement>('[aria-checked="true"]'); if (on) setAt(on.offsetLeft + on.offsetWidth / 2); };
    place(); const ro = new ResizeObserver(place); if (box.current) ro.observe(box.current); void document.fonts?.ready.then(place); return () => ro.disconnect();
  }, [value]);
  return <div ref={box} className="words" role="radiogroup" aria-label={label} onKeyDown={arrows(options, value, onPick)}>
    {options.map(o => <button key={o.value} type="button" role="radio" data-value={o.value} aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onPick(o.value)}>{o.label}</button>)}
    {at !== null && <i className="words__at" style={{ transform: `translateX(${at}px)` }}><Bead /></i>}
  </div>;
}

/** The marbles by name, each with its point. */
export function Index({ value, onPick }: { value: PaletteName; onPick: (id: PaletteName) => void }) {
  const all = BUILT_INS.map(id => ({ value: id, label: paletteLabel(id) }));
  return <div className="index" role="radiogroup" aria-label="Marble" data-in="2" onKeyDown={arrows(all, value, onPick)}>
    {all.map(o => <button key={o.value} type="button" role="radio" data-value={o.value} aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onPick(o.value)}><span>{o.label}</span><Bead colors={colorsOf(o.value)} /></button>)}
  </div>;
}

/**
 * The circle: a dial around the marble. Its choices stand around it, and the point rolls to the one you take. On a phone
 * (`turns`) the dial itself turns instead, and the choice comes to the foot of it, under the thumb.
 */
export function Dial<T extends string>({ label, options, value, onPick, voice, turns, tours, children }: { label: string; options: readonly Option<T>[]; value: T; onPick: (v: T) => void; voice?: boolean; turns?: boolean; /** It is going round by itself: slower, so it is seen to turn. */ tours?: boolean; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), bead = useRef<HTMLElement>(null), now = useRef({ value, voice, options, turns, tours }); now.current = { value, voice, options, turns, tours };
  const state = useRef({ at: options.findIndex(o => o.value === value), drawn: 0, held: null as number | null, swell: 0, roll: 0 });
  const step = turns ? 44 : 360 / options.length;
  useEffect(() => {
    const s = state.current; s.at = Math.max(0, now.current.options.findIndex(o => o.value === now.current.value)); s.drawn = calm() ? 1 : 0;
    return onTick((dt, t) => {
      const el = box.current, c = canvas.current; if (!el || !c || !el.offsetWidth || getComputedStyle(el).visibility === 'hidden') { s.drawn = calm() ? 1 : 0; return; }
      const { options: all, value: v, voice: on, turns: turning } = now.current, n = all.length, D = el.offsetWidth, R = D / 2, pad = 36, still = calm();
      const goal = s.held ?? Math.max(0, all.findIndex(o => o.value === v)); let d = goal - s.at; d -= Math.round(d / n) * n; // the short way round
      const go = still ? d : d - ease(d, 0, s.held !== null ? 22 : now.current.tours ? 3.2 : 7, dt); s.at = (s.at + go + n) % n; s.roll += go * (360 / n) * (R / 8);
      s.drawn = still ? 1 : Math.min(1, s.drawn + dt / 1.5); s.swell = ease(s.swell, on && !still ? voiceLevel(t) : 0, 12, dt);
      const each = turning ? 44 : 360 / n, start = turning ? 90 - s.at * each : -90, chosen = turning ? 90 : -90 + s.at * each;
      const g = pen(c, D + pad * 2, D + pad * 2), ink = getComputedStyle(el).color, m = R + pad, k = 1 - (1 - s.drawn) ** 3; g.strokeStyle = ink; g.lineCap = 'butt';
      // The compass goes round once, then the ticks follow it.
      g.globalAlpha = 0.5; g.lineWidth = 1; g.beginPath(); g.arc(m, m, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.stroke();
      const per = turning ? 8 : Math.round(112 / n), marks = turning ? Math.round(360 / (each / per)) : n * per, gap = turning ? each / per : 360 / marks;
      for (let i = 0; i < marks; i++) {
        let a = start + i * gap; const round = ((a + 90) % 360 + 360) % 360; if (round / 360 > k) continue; const major = i % per === 0;
        let off = a - chosen; off -= Math.round(off / 360) * 360; const px = (off / 180) * Math.PI * R, len = tick(px, major, s.swell); a *= Math.PI / 180;
        g.globalAlpha = Math.min(1, strong(px, major)); g.beginPath(); g.moveTo(m + Math.cos(a) * (R + 3), m + Math.sin(a) * (R + 3)); g.lineTo(m + Math.cos(a) * (R + 3 + len), m + Math.sin(a) * (R + 3 + len)); g.stroke();
      }
      const a = (chosen * Math.PI) / 180; if (bead.current) { bead.current.style.transform = `translate(${R + Math.cos(a) * R}px, ${R + Math.sin(a) * R}px) rotate(${s.roll}deg)`; bead.current.style.opacity = String(Math.max(0, k * 3 - 2)); }
      el.querySelectorAll<HTMLElement>('[role="radio"]').forEach((b, i) => {
        let from = i - s.at; from -= Math.round(from / n) * n; const deg = turning ? 90 - from * each : -90 + i * each, x = Math.cos((deg * Math.PI) / 180), y = Math.sin((deg * Math.PI) / 180), out = R + (turning ? 34 : 38 - Math.abs(y) * 10);
        // Beside the chosen one, a long word moves in rather than leave a narrow screen.
        const w = turning ? b.offsetWidth : 0, room = innerWidth / 2 - 6, over = turning ? Math.max(0, x * out + (w * (x + 1)) / 2 - room) - Math.max(0, -x * out + (w * (1 - x)) / 2 - room) : 0;
        b.style.transform = `translate(${R + x * out - over}px, ${R + y * out}px) translate(${(x - 1) * 50}%, ${(y - 1) * 50}%)`;
        const seen = turning ? Math.max(0, 1 - Math.max(0, Math.abs(from) - 0.15) * 0.08) * (Math.abs(from) > 1.4 ? Math.max(0, 1 - (Math.abs(from) - 1.4) * 4) : 1) : 1;
        b.style.opacity = String(seen * Math.max(0, k * 2 - 1)); b.style.pointerEvents = seen < 0.2 ? 'none' : '';
      });
    });
  }, []);
  // It can be taken hold of and turned: by the ring, and where it turns under the thumb, by a sweep across the marble too.
  const angle = (e: PointerEvent) => { const b = box.current!.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; return { deg: (Math.atan2(y, x) * 180) / Math.PI, far: Math.hypot(x, y) - b.width / 2 }; };
  const grip = useRef<{ deg: number; at: number; x: number; y: number; ring: boolean; on: boolean; speed: number; last: number; when: number } | null>(null), n = options.length;
  const hold = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget, a = angle(e), ring = Math.abs(a.far) <= 34 && !(e.target as Element).closest('button'); el.toggleAttribute('data-own', ring); // else up and down still belong to the page
    if (!ring && !turns) return; grip.current = { deg: a.deg, at: state.current.at, x: e.clientX, y: e.clientY, ring, on: ring, speed: 0, last: state.current.at, when: e.timeStamp };
    if (ring) { el.setPointerCapture(e.pointerId); if (!turns) state.current.held = ((a.deg + 90) / step + n) % n; }
  };
  const turn = (e: PointerEvent<HTMLDivElement>) => {
    const g = grip.current; if (!g) return; const a = angle(e), dx = e.clientX - g.x;
    if (!g.on) { const dy = e.clientY - g.y; if (Math.hypot(dx, dy) < 6) return; if (Math.abs(dx) < Math.abs(dy)) { grip.current = null; return; } g.on = true; g.x = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); return; }
    let to: number; if (!turns) to = (a.deg + 90) / step; else if (g.ring) { let d = a.deg - g.deg; d -= Math.round(d / 360) * 360; to = g.at + d / step; } else to = g.at - dx / ((e.currentTarget.offsetWidth / 2) * ((step * Math.PI) / 180));
    const s = Math.max(0.001, (e.timeStamp - g.when) / 1000); g.speed += ((to - g.last) / s - g.speed) * Math.min(1, s * 25); g.last = to; g.when = e.timeStamp; state.current.held = ((to % n) + n) % n;
  };
  const drop = (e: PointerEvent) => {
    const g = grip.current; grip.current = null; const h = state.current.held; state.current.held = null; if (!g?.on || h === null) return;
    const flick = turns && e.timeStamp - g.when < 90 ? Math.max(-1.4, Math.min(1.4, g.speed * 0.16)) : 0, rest = Math.round(h + flick); onPick(options[((rest % n) + n) % n]!.value);
  };
  return <div ref={box} className={`dial ${turns ? 'dial--turns' : ''}`} onPointerDown={hold} onPointerMove={turn} onPointerUp={drop} onPointerCancel={drop}>
    <canvas ref={canvas} aria-hidden="true" />{children}<i ref={bead} className="dial__at"><Bead /></i>
    <div role="radiogroup" aria-label={label} onKeyDown={arrows(options, value, onPick)}>
      {options.map(o => <button key={o.value} type="button" role="radio" data-value={o.value} aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onPick(o.value)}>{o.label}</button>)}
    </div>
  </div>;
}

/** The line, as a rule: the marble rides on it and the ticks rise to meet it. */
export function Rule({ label, min = 0, max = 1, value, onChange }: { label: string; min?: number; max?: number; value: number; onChange: (v: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), bead = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), goal = useRef(0), at = useRef<number | null>(null); goal.current = (value - min) / (max - min);
  useEffect(() => onTick(dt => {
    const c = canvas.current, el = box.current; if (!c || !el || !el.offsetWidth || getComputedStyle(el).visibility === 'hidden') return;
    at.current = at.current === null || calm() ? goal.current : ease(at.current, goal.current, 18, dt); const w = el.offsetWidth, g = pen(c, w, 44), x0 = at.current * (w - 1), y = 34; g.strokeStyle = getComputedStyle(el).color; g.lineWidth = 1;
    g.globalAlpha = 0.5; g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); g.stroke();
    const n = Math.round(w / 8 / 10) * 10; for (let i = 0; i <= n; i++) { const x = Math.round((i / n) * (w - 1)) + 0.5, d = x - x0, major = i % 10 === 0; g.globalAlpha = Math.min(1, strong(d, major)); g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x, y - 3 - tick(d, major, 0)); g.stroke(); }
    if (bead.current) bead.current.style.transform = `translate(${x0}px, ${y}px) rotate(${(x0 / 8) * 57}deg)`;
  }), []);
  const set = (e: PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); onChange(Math.round((min + Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)) * (max - min)) * 100) / 100); };
  const key = (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); onChange(Math.round(Math.min(max, Math.max(min, value + (d * (max - min)) / 40)) * 100) / 100); };
  return <div className="rule"><div className="rule__head"><span>{label}</span><span>{Math.round(goal.current * 100)}</span></div>
    <div ref={box} className="rule__line" data-own role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} onKeyDown={key}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); set(e); }} onPointerMove={e => { if (e.buttons) set(e); }}><canvas ref={canvas} aria-hidden="true" /><i ref={bead}><Bead /></i></div></div>;
}

// The disc of colour: hue goes round it; from white in the middle, through the fullest colour half way, to dark at the rim.
const MID = 0.76, FULL = 0.17, RIM = 0.36;
/** The fullest colour a screen can show at this lightness and hue, up to the one asked for: no bands where it runs out. */
const within = ([L, c, h]: Lch): Lch => { let lo = 0, hi = c; const ok = (x: number) => raw([L, x, h]).every(v => v > 0 && v < 1); if (ok(c)) return [L, c, h]; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } return [L, lo, h]; };
const colorAt = (deg: number, r: number) => { const k = r < 0.5 ? r / 0.5 : (r - 0.5) / 0.5; return lchToHex(within(r < 0.5 ? [0.985 + (MID - 0.985) * k ** 1.1, FULL * k ** 0.9, deg] : [MID + (RIM - MID) * k ** 1.25, FULL + (0.13 - FULL) * k, deg])); };
const spotOf = (hex: string) => { const [L, , h] = hexToLch(hex); return { deg: (h + 360) % 360, r: L > MID ? 0.5 * Math.min(1, Math.max(0, (0.985 - L) / (0.985 - MID))) ** (1 / 1.1) : 0.5 + 0.5 * Math.min(1, (MID - L) / (MID - RIM)) ** 0.8 }; };
let disc: ImageData | null = null;
function paintDisc() {
  const N = 128, img = new ImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (x + 0.5) / N * 2 - 1, dy = (y + 0.5) / N * 2 - 1, r = Math.min(1, Math.hypot(dx, dy)), hex = colorAt(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, r), i = (y * N + x) * 4; for (let k = 0; k < 3; k++) img.data[i + k] = parseInt(hex.slice(1 + k * 2, 3 + k * 2), 16); img.data[i + 3] = 255; }
  return img;
}
const NAMES = ['Ground', 'First', 'Second', 'Third'];
/** Four points on a disc of colour, joined like a figure in Euclid: the four colours of a marble. */
export function Disc({ colors, onChange }: { colors: Colors; onChange: (c: Colors) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), held = useRef<number | null>(null), [spots, setSpots] = useState(() => colors.map(spotOf)), mine = useRef(colors);
  useEffect(() => { const c = canvas.current!; c.width = c.height = 128; c.getContext('2d')!.putImageData((disc ??= paintDisc()), 0, 0); }, []);
  if (mine.current !== colors) { mine.current = colors; setSpots(colors.map(spotOf)); }
  const xy = ({ deg, r }: { deg: number; r: number }) => ({ x: 50 + Math.cos((deg * Math.PI) / 180) * r * 50, y: 50 + Math.sin((deg * Math.PI) / 180) * r * 50 });
  const put = (i: number, deg: number, r: number) => { const next = [...colors] as Colors; next[i] = colorAt((deg + 360) % 360, Math.min(1, Math.max(0, r))); mine.current = next; setSpots(s => s.map((v, k) => (k === i ? { deg: (deg + 360) % 360, r: Math.min(1, Math.max(0, r)) } : v))); onChange(next); };
  const from = (e: PointerEvent) => { const b = box.current!.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 2 - 1, y = ((e.clientY - b.top) / b.height) * 2 - 1; return { x, y, deg: (Math.atan2(y, x) * 180) / Math.PI, r: Math.hypot(x, y) }; };
  const at = spots.map(xy);
  return <div ref={box} className="disc" data-own
    onPointerDown={e => { const p = from(e); if (p.r > 1.12) return; const near = at.map((s, i) => ({ i, d: Math.hypot(s.x / 50 - 1 - p.x, s.y / 50 - 1 - p.y) })).sort((a, b) => a.d - b.d)[0]!; held.current = near.i; e.currentTarget.setPointerCapture(e.pointerId); put(near.i, p.deg, p.r); }}
    onPointerMove={e => { if (held.current !== null) { const p = from(e); put(held.current, p.deg, p.r); } }} onPointerUp={() => { held.current = null; }} onPointerCancel={() => { held.current = null; }}>
    <canvas ref={canvas} aria-hidden="true" />
    <svg viewBox="0 0 100 100" aria-hidden="true"><polygon points={at.map(p => `${p.x},${p.y}`).join(' ')} vectorEffect="non-scaling-stroke" /></svg>
    {at.map((p, i) => <button key={i} type="button" role="slider" aria-label={`${NAMES[i]} colour`} aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(spots[i]!.deg)} aria-valuetext={colors[i]} style={{ left: `${p.x}%`, top: `${p.y}%`, background: colors[i] }}
      onKeyDown={e => { const s = spots[i]!, d = { ArrowRight: [6, 0], ArrowLeft: [-6, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] }[e.key]; if (!d) return; e.preventDefault(); put(i, s.deg + d[0]!, s.r + d[1]!); }} />)}
  </div>;
}
