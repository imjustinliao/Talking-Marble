// The circle: a clock around the marble, with two hands. What it does (its state) stands on the right, how it feels (its
// emotion) on the left, so a pair is set like the time. Sixty marks, one a second: a state is four of them, a feeling
// three, and a lap of exactly a minute passes them all. Until you choose, a hand goes round by itself, as a second hand does.
// On a phone the hands stand still, at the top and at the foot, and the two halves of the circle turn under your thumb.
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ON_DIAL } from '../presets';
import { voiceLevel } from '../simulated';
import { pen, strong, tick } from './draw';
import { talks } from './film';
import { arrows, Bead } from './parts';
import { calm, ease, onTick, smooth } from './tick';

type Ring = 'state' | 'emotion';
interface Pair { state: string; emotion: string }
/** Where the first word of each stands and how far apart they are, in degrees, 0 at three o'clock. */
const ARC = { state: { all: ON_DIAL.state, first: -72, gap: 24 }, emotion: { all: ON_DIAL.emotion, first: 108, gap: 18 } };
const RINGS = ['state', 'emotion'] as const, TURN = 42, SECOND = 6, RAD = Math.PI / 180;
/** What the one half does while the hand is on the other. */
const REST: Pair = { state: 'speaking', emotion: 'none' };
const within = (v: number, n: number) => Math.min(n - 1, Math.max(0, v)), wrap = (v: number, n: number) => ((v % n) + n) % n, short = (v: number, n: number) => v - Math.round(v / n) * n;

export function Clock({ slot, state, emotion, set, sweeps, turns }: Pair & { slot: string; set: (now: Partial<Pair>) => void; /** It goes round by itself until something is chosen. */ sweeps?: boolean; /** For a small screen. */ turns?: boolean }) {
  const [chose, setChose] = useState(false), box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef({ state, emotion, set, turns, runs: false }); now.current = { state, emotion, set, turns, runs: !!sweeps && !chose };
  const index = (r: Ring, v: string) => Math.max(0, ARC[r].all.findIndex(o => o.value === v)), pick = (r: Ring, v: string) => { setChose(true); set({ [r]: v }); };
  const s = useRef({ drawn: 0, swell: 0, trail: 0, hand: ARC.state.first + index('state', state) * ARC.state.gap, state: { at: index('state', state), held: null as number | null, roll: 0 }, emotion: { at: index('emotion', emotion), held: null as number | null, roll: 0 } }).current;

  useEffect(() => { s.drawn = calm() ? 1 : 0; return onTick((dt, t) => {
    const el = box.current, c = canvas.current; if (!el || !c || !el.offsetWidth || getComputedStyle(el).visibility === 'hidden') { s.drawn = calm() ? 1 : 0; return; }
    const { turns: turning, runs, ...is } = now.current, D = el.offsetWidth, R = D / 2, pad = 40, still = calm(), sweep = runs && !still && s.state.held === null && s.emotion.held === null;
    s.drawn = still ? 1 : Math.min(1, s.drawn + dt / 1.5); s.swell = ease(s.swell, talks(is.state) && !still ? voiceLevel(t) : 0, 12, dt); s.trail = ease(s.trail, sweep ? 1 : 0, 3, dt);
    let on: Ring = s.hand < 90 ? 'state' : 'emotion';
    if (sweep) {
      s.hand += SECOND * dt * Math.min(1, s.drawn * 2); const { first, gap, all } = ARC[on], last = first + (all.length - 1) * gap;
      if (turning ? s.hand > last + gap / 2 : on === 'state' ? s.hand >= 90 : s.hand >= 270) { on = on === 'state' ? 'emotion' : 'state'; s.hand = turning ? ARC[on].first - ARC[on].gap / 4 : on === 'state' ? s.hand - 360 : s.hand; }
      const over = { ...REST, [on]: ARC[on].all[within(Math.round((s.hand - ARC[on].first) / ARC[on].gap), ARC[on].all.length)]!.value }; if (over.state !== is.state || over.emotion !== is.emotion) is.set(over);
    }
    for (const r of RINGS) {
      const a = s[r], { all, first, gap } = ARC[r], n = all.length, led = sweep && r === on, goal = led ? within((s.hand - first) / gap, n) : a.held ?? Math.max(0, all.findIndex(o => o.value === is[r]));
      const d = turning ? short(goal - a.at, n) : goal - a.at, go = still || (led && Math.abs(d) < 0.06) ? d : d - ease(d, 0, a.held !== null ? 22 : 7, dt); a.at = turning ? wrap(a.at + go, n) : a.at + go; a.roll += (go * (turning ? TURN : gap) * R) / 12;
    }
    const g = pen(c, D + pad * 2, D + pad * 2), ink = getComputedStyle(el).color, m = R + pad, k = 1 - (1 - s.drawn) ** 3, tips = { state: turning ? 90 : ARC.state.first + s.state.at * ARC.state.gap, emotion: turning ? -90 : ARC.emotion.first + s.emotion.at * ARC.emotion.gap };
    g.strokeStyle = g.fillStyle = ink; const spoke = (deg: number, r0: number, r1: number) => { const x = Math.cos(deg * RAD), y = Math.sin(deg * RAD); g.beginPath(); g.moveTo(m + x * r0, m + y * r0); g.lineTo(m + x * r1, m + y * r1); g.stroke(); };
    // The compass goes round once, then the marks follow it.
    g.globalAlpha = 0.6; g.lineWidth = 1; g.beginPath(); g.arc(m, m, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.stroke();
    // Where the hand has just been: a crescent on the circle, thinning out behind it.
    const hand = turning ? tips[on] : s.hand, back = turning && on === 'state' ? 1 : -1, long = turning ? 84 : 120;
    if (s.trail > 0.01) { const w = 3 * s.trail * k; g.globalAlpha = 1; g.beginPath(); for (let i = 0; i <= 96; i++) { const j = i <= 48 ? i : 96 - i, a = (hand + (back * long * j) / 48) * RAD, r = R + (i <= 48 ? 1 : -1) * w * (1 - j / 48) ** 1.3; g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r); } g.fill(); }
    const mark = (deg: number, off: number, major: boolean, behind: number, share = 1) => { // `off`: degrees from the nearest hand
      if ((((deg + 90) % 360 + 360) % 360) / 360 > k) return; const px = off * RAD * R, after = behind > 0 ? Math.exp(-behind / 34) * s.trail : 0;
      g.globalAlpha = Math.min(1, Math.max(strong(px, major), after)) * share; g.lineWidth = major ? 1.5 : 1; spoke(deg, R + 4, R + 4 + Math.max(tick(px, major, s.swell), 6 + 16 * after));
    };
    if (turning) for (const r of RINGS) { const { at } = s[r]; for (let i = Math.ceil((at - 2) * 7); i <= (at + 2) * 7; i++) { const off = (i / 7 - at) * TURN; mark(r === 'state' ? 90 - off : -90 + off, off, i % 7 === 0, r === on ? -off : 0, smooth((86 - Math.abs(off)) / 26)); } }
    else for (let i = 0; i < 60; i++) { const deg = -90 + i * SECOND, near = RINGS.map(r => Math.abs(short(deg - tips[r], 360))); mark(deg, Math.min(...near), RINGS.some(r => { const p = (short(deg - ARC[r].first - 72, 360) + 72) / ARC[r].gap; return p >= 0 && p <= 144 / ARC[r].gap && p % 1 === 0; }), wrap(hand - deg, 360)); }
    g.globalAlpha = Math.max(0, k * 3 - 2); g.lineWidth = 1.5; for (const r of RINGS) spoke(tips[r], R * 0.79, R); if (!turning) { g.globalAlpha *= s.trail; spoke(hand, R * 0.79, R); }
    for (const r of RINGS) {
      const { all } = ARC[r], n = all.length, a = s[r], bead = el.querySelector<HTMLElement>(`[data-hand="${r}"]`)!; bead.style.transform = `translate(${R + Math.cos(tips[r] * RAD) * R}px, ${R + Math.sin(tips[r] * RAD) * R}px) rotate(${a.roll}deg)`; bead.style.opacity = String(Math.max(0, k * 3 - 2));
      el.querySelectorAll<HTMLElement>(`[data-ring="${r}"] button`).forEach((b, i) => {
        const from = turning ? short(i - a.at, n) : i - a.at, deg = turning ? (r === 'state' ? 90 - from * TURN : -90 + from * TURN) : ARC[r].first + i * ARC[r].gap, x = Math.cos(deg * RAD), y = Math.sin(deg * RAD), out = R + (turning ? 38 : 42 - Math.abs(y) * 8);
        const grown = 1 + (D < 240 && !turning ? 0.08 : 0.26) * smooth(1 - Math.abs(from) * 1.5); // the word a hand is at
        // Beside the chosen one, a long word moves in rather than leave a narrow screen.
        const w = turning ? b.offsetWidth * grown : 0, room = innerWidth / 2 - 6, over = turning ? Math.max(0, x * out + (w * (x + 1)) / 2 - room) - Math.max(0, -x * out + (w * (1 - x)) / 2 - room) : 0;
        b.style.transform = `translate(${R + x * out - over}px, ${R + y * out}px) scale(${grown}) translate(${(x - 1) * 50}%, ${(y - 1) * 50}%)`;
        const seen = turning ? Math.max(0, 1 - Math.max(0, Math.abs(from) - 0.15) * 0.08) * (Math.abs(from) > 1.4 ? Math.max(0, 1 - (Math.abs(from) - 1.4) * 4) : 1) : 1;
        b.style.opacity = String(seen * Math.max(0, k * 2 - 1)); b.style.pointerEvents = seen < 0.12 ? 'none' : '';
      });
    }
  }); }, []);

  // Either half can be taken hold of and turned: by the circle, and where it turns, by a sweep across the marble too.
  const grip = useRef<{ r: Ring; deg: number; at: number; x: number; y: number; ring: boolean; on: boolean; speed: number; last: number; when: number } | null>(null);
  const where = (e: PointerEvent) => { const b = box.current!.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2; return { deg: Math.atan2(y, x) / RAD, far: Math.hypot(x, y) - b.width / 2, r: ((turns ? y < 0 : x < 0) ? 'emotion' : 'state') as Ring }; };
  const along = (r: Ring, deg: number) => within((short(deg - ARC[r].first - 72, 360) + 72) / ARC[r].gap, ARC[r].all.length);
  const hold = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget, a = where(e), ring = Math.abs(a.far) <= 34 && !(e.target as Element).closest('button'); el.toggleAttribute('data-own', ring); // else up and down still belong to the page
    if (!ring && !turns) return; grip.current = { r: a.r, deg: a.deg, at: s[a.r].at, x: e.clientX, y: e.clientY, ring, on: ring, speed: 0, last: s[a.r].at, when: e.timeStamp };
    if (ring) { el.setPointerCapture(e.pointerId); if (!turns) s[a.r].held = along(a.r, a.deg); }
  };
  const turn = (e: PointerEvent<HTMLDivElement>) => {
    const h = grip.current; if (!h) return; const dx = e.clientX - h.x;
    if (!h.on) { const dy = e.clientY - h.y; if (Math.hypot(dx, dy) < 6) return; if (Math.abs(dx) < Math.abs(dy)) { grip.current = null; return; } h.on = true; h.x = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); return; }
    const a = where(e), to = !turns ? along(h.r, a.deg) : h.ring ? h.at + (short(a.deg - h.deg, 360) / TURN) * (h.r === 'state' ? 1 : -1) : h.at - dx / ((e.currentTarget.offsetWidth / 2) * TURN * RAD);
    h.speed += ((to - h.last) / Math.max(0.001, (e.timeStamp - h.when) / 1000) - h.speed) * Math.min(1, (e.timeStamp - h.when) / 40); h.last = to; h.when = e.timeStamp; s[h.r].held = turns ? wrap(to, ARC[h.r].all.length) : to;
  };
  const drop = (e: PointerEvent) => {
    const h = grip.current; grip.current = null; if (!h) return; const { held } = s[h.r], { all } = ARC[h.r]; s[h.r].held = null; if (!h.on || held === null) return;
    const flick = turns && e.timeStamp - h.when < 90 ? Math.max(-1.4, Math.min(1.4, h.speed * 0.16)) : 0; pick(h.r, all[wrap(Math.round(held + flick), all.length)]!.value);
  };
  const is = { state, emotion };
  return <div ref={box} className={`dial ${turns ? 'dial--turns' : ''}`} onPointerDown={hold} onPointerMove={turn} onPointerUp={drop} onPointerCancel={drop}>
    <canvas ref={canvas} aria-hidden="true" /><i data-slot={slot} />
    {RINGS.map(r => <div key={r} data-ring={r} role="radiogroup" aria-label={r === 'state' ? 'State' : 'Emotion'} onKeyDown={arrows(ARC[r].all, is[r], v => pick(r, v))}>
      <span className="dial__of" aria-hidden="true">{r === 'state' ? 'State' : 'Emotion'}</span><i data-hand={r}><Bead /></i>
      {ARC[r].all.map(o => <button key={o.value} type="button" role="radio" data-value={o.value} aria-checked={o.value === is[r]} tabIndex={o.value === is[r] ? 0 : -1} onClick={() => pick(r, o.value)}>{o.label}</button>)}
    </div>)}
  </div>;
}
