import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

type HSV = { h: number; s: number; v: number };
const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const HEX = /^#?([0-9a-f]{6})$/i;

function hexToHsv(hex: string): HSV {
  const m = HEX.exec(hex.trim());
  const n = m ? parseInt(m[1]!, 16) : 0;
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}
function hsvToHex({ h, s, v }: HSV): string {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return `#${[f(5), f(3), f(1)].map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Several colours, one at a time: a row of beads, and below it the field, hue and hex of the bead you pressed. */
export function ColorPicker({ labels, values, onChange }: { labels: string[]; values: readonly string[]; onChange: (i: number, hex: string) => void }) {
  const [on, setOn] = useState(1);
  return (
    <div className="cpick">
      <div className="cpick__beads">
        {labels.map((l, i) => (
          <button key={l} type="button" className="cpick__swatch" style={{ ['--c' as string]: values[i] }} aria-label={`${l}: ${values[i]}`} aria-pressed={i === on} onClick={() => setOn(i)}>
            <span /><small aria-hidden="true">{l}</small>
          </button>
        ))}
      </div>
      <Field key={on} value={values[on]!} onChange={hex => onChange(on, hex)} />
    </div>
  );
}

/** Keyboard: arrows move in the field, Shift for big steps. */
function Field({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [hex, setHex] = useState(value);
  const field = useRef<HTMLDivElement>(null);
  // Follow the value when it changes from outside (Start over, another palette).
  useEffect(() => {
    if (value.toLowerCase() !== hsvToHex(hsv).toLowerCase()) setHsv(hexToHsv(value));
    setHex(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const commit = (next: HSV) => { setHsv(next); const h = hsvToHex(next); setHex(h); onChange(h); };
  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const r = field.current!.getBoundingClientRect();
    commit({ ...hsv, s: clamp((e.clientX - r.left) / r.width), v: clamp(1 - (e.clientY - r.top) / r.height) });
  };
  const onFieldKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = e.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, Partial<HSV>> = {
      ArrowLeft: { s: clamp(hsv.s - d) }, ArrowRight: { s: clamp(hsv.s + d) },
      ArrowUp: { v: clamp(hsv.v + d) }, ArrowDown: { v: clamp(hsv.v - d) },
    };
    if (!moves[e.key]) return;
    e.preventDefault();
    commit({ ...hsv, ...moves[e.key] });
  };
  return (
    <>
      <div
        ref={field} className="cpick__field" role="slider" tabIndex={0} aria-label="Saturation and brightness"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hsv.s * 100)}
        aria-valuetext={`saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
        style={{ ['--hue' as string]: `hsl(${hsv.h} 100% 50%)` }}
        onPointerDown={e => { field.current!.setPointerCapture(e.pointerId); fromPointer(e); }}
        onPointerMove={e => { if (e.buttons) fromPointer(e); }}
        onKeyDown={onFieldKey}
      >
        <span className="cpick__thumb" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }} />
      </div>
      <div className="cpick__row">
        <input className="cpick__hue" type="range" min={0} max={359} value={Math.round(hsv.h)} aria-label="Hue" onChange={e => commit({ ...hsv, h: +e.target.value })} />
        <input className="cpick__hex mono" value={hex} spellCheck={false} maxLength={7} aria-label="Hex"
          onChange={e => {
            const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`;
            setHex(v);
            if (HEX.test(v)) { setHsv(hexToHsv(v)); onChange(v.toLowerCase()); }
          }} />
      </div>
    </>
  );
}
