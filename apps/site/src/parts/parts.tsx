// The six parts everything is made of, after Greek geometry: a point, a line, a circle, a slab, a frame, a flute.
// One rule: the small marble (the point) rolls to whatever is chosen. Nothing else ever means "chosen".
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { calm, ease, onTick } from './tick';
import { hexToLch, lchToHex, raw, type Lch } from './color';
import type { PaletteName } from 'talking-marble';
import { BUILT_INS, colorsOf, paletteLabel, type Colors } from '../palettes';
import { pen, strong, tick } from './draw';
import { Icon, type Sign } from './Icon';

export interface Option<T extends string> { value: T; label: string }
const press = (e: PointerEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--x', `${e.clientX - b.left}px`); e.currentTarget.style.setProperty('--y', `${e.clientY - b.top}px`); };
/** Arrow keys in a group of choices. */
export function arrows<T extends string>(options: readonly Option<T>[], value: T, onPick: (v: T) => void) {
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

/** A word, a sign, or both. With a sign alone it is square, and `label` is its name. */
interface Act { children?: ReactNode; icon?: Sign; onClick?: (e: MouseEvent<HTMLElement>) => void; href?: string; label?: string }
function act(kind: string, { children, icon, onClick, href, label }: Act) {
  const props = { className: children ? kind : `${kind} ${kind}--sign`, onPointerEnter: press, onPointerDown: press, 'aria-label': label, title: children ? undefined : label }, face = <span>{icon && <Icon name={icon} />}{children}</span>;
  return href ? <a {...props} href={href}>{face}</a> : <button {...props} type="button" onClick={onClick}>{face}</button>;
}
/** The slab: cut stone, for the one thing to do. Under a hand, colour runs through its veins. */
export const Slab = (p: Act) => act('slab', p);
/** The frame: four corner marks, for the other thing to do. Under a hand, the lines meet. */
export const Frame = (p: Act) => act('frame', p);

/** A small window: the clock turns under the thumb, and what stood beside it stands below. */
export function useSmall() {
  const q = '(max-width: 38rem), (max-width: 52rem) and (min-height: 34.01rem)', [on, set] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return on;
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

interface Along { label: string; min?: number; max?: number; value: number; onChange: (v: number) => void; /** How it is said aloud. */ text?: string; /** How far an arrow key goes. */ step?: number; /** Where it is this very moment (0 to 1), for what moves by itself. */ live?: () => number }
/** The line, as a rule: the marble rides on it and the ticks rise to meet it. */
export function Track({ label, min = 0, max = 1, value, onChange, text, step = (max - min) / 40, live }: Along) {
  const canvas = useRef<HTMLCanvasElement>(null), bead = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), goal = useRef(0), at = useRef<number | null>(null), now = useRef(live); goal.current = (value - min) / (max - min); now.current = live;
  useEffect(() => onTick(dt => {
    const c = canvas.current, el = box.current; if (!c || !el || !el.offsetWidth || getComputedStyle(el).visibility === 'hidden') return;
    const to = now.current?.() ?? goal.current; at.current = at.current === null || calm() ? to : ease(at.current, to, 18, dt); const w = el.offsetWidth, g = pen(c, w, 44), x0 = at.current * (w - 1), y = 34; g.strokeStyle = getComputedStyle(el).color; g.lineWidth = 1;
    g.globalAlpha = 0.5; g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); g.stroke();
    const n = Math.round(w / 8 / 10) * 10; for (let i = 0; i <= n; i++) { const x = Math.round((i / n) * (w - 1)) + 0.5, d = x - x0, major = i % 10 === 0; g.globalAlpha = Math.min(1, strong(d, major)); g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x, y - 3 - tick(d, major, 0)); g.stroke(); }
    if (bead.current) bead.current.style.transform = `translate(${x0}px, ${y}px) rotate(${(x0 / 8) * 57}deg)`;
  }, 'over'), []);
  const set = (e: PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); onChange(Math.round((min + Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)) * (max - min)) * 100) / 100); };
  const key = (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); onChange(Math.round(Math.min(max, Math.max(min, value + d * step)) * 100) / 100); };
  return <div ref={box} className="rule__line" data-own role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={text} onKeyDown={key}
    onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); set(e); }} onPointerMove={e => { if (e.buttons) set(e); }}><canvas ref={canvas} aria-hidden="true" /><i ref={bead}><Bead /></i></div>;
}
export const Rule = (p: Along) => <div className="rule"><div className="rule__head"><span>{p.label}</span><span>{Math.round(((p.value - (p.min ?? 0)) / ((p.max ?? 1) - (p.min ?? 0))) * 100)}</span></div><Track {...p} /></div>;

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
