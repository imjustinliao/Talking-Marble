// The six parts by themselves, live, on dark ground and on pale: /parts.html (dev only, not in the build).
import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { emotions, states, TalkingMarble } from 'talking-marble';
import { INSTALL } from './code';
import { calm, onTick } from './tick';
import { colorsOf, type Colors } from '../palettes';
import { useSimulatedLevel } from '../simulated';
import { linear } from './color';
import { Bead, Dial, Disc, Frame, Rule, Slab, useCopy, Words } from './parts';
import { PLACES } from './places';
import { createSky } from './sky';
import './parts.css';
import './sheet.css';

const GROUNDS = [{ value: 'columns', label: 'Stone' }, { value: 'ink', label: 'Night' }, { value: 'water', label: 'Water' }, { value: 'rose', label: 'Sand' }] as const;
type Ground = (typeof GROUNDS)[number]['value'];
const names = (all: object) => Object.keys(all).map(s => ({ value: s, label: s[0]!.toUpperCase() + s.slice(1) }));
const Part = ({ letter, name, wide, children }: { letter: string; name: string; wide?: boolean; children: ReactNode }) => <section className={`part ${wide ? 'part--wide' : ''}`}><h2><i>{letter}</i>{name}</h2><div>{children}</div></section>;

function Parts() {
  const canvas = useRef<HTMLCanvasElement>(null), root = useRef<HTMLDivElement>(null), [ground, setGround] = useState<Ground>('columns'), now = useRef({ a: 'columns' as Ground, b: 'columns' as Ground, t: 1 }), { done, copy } = useCopy();
  const [state, setState] = useState('speaking'), [emotion, setEmotion] = useState('happy'), [ring, setRing] = useState<'state' | 'emotion'>('state'), [mine, setMine] = useState<Colors>(colorsOf('pearl')), [flow, setFlow] = useState(0.4), level = useSimulatedLevel(state === 'speaking' || state === 'listening');
  useEffect(() => { if (now.current.b !== ground) now.current = { a: now.current.b, b: ground, t: calm() ? 1 : 0 }; }, [ground]);
  useEffect(() => { mine.forEach((c, i) => document.documentElement.style.setProperty(`--p${i}`, c)); }, [mine]);
  useEffect(() => {
    document.body.style.overflow = 'hidden'; const sky = createSky(canvas.current!); document.documentElement.classList.toggle('plain', !sky); if (!sky) return; const dark = [0, 0, 0];
    const stop = onTick(dt => {
      const n = now.current; if (n.t < 1 && sky.has(n.b)) n.t = Math.min(1, n.t + dt / 1.3); const e = n.t * n.t * (3 - 2 * n.t); sky.ready(n.b);
      const panels = [...root.current!.querySelectorAll<HTMLElement>('[data-flute]')].map(el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, on: 1, dim: PLACES[n.b].ink === 'dark' ? 0 : 1 }; });
      sky.draw(calm() ? 0 : dt, n.t < 1 ? n.a : n.b, n.b, n.t < 1 ? e : 0, 1, { x: 0, y: 0, r: 100, strength: 0, a: linear('#ffffff'), b: dark }, panels, [0, 0]);
    }, true);
    return () => { stop(); sky.stop(); };
  }, []);
  return <><canvas ref={canvas} className="sky" aria-hidden="true" />
    <div ref={root} className="sheet" data-ink={PLACES[ground].ink}>
      <header><h1>Parts</h1><Words label="Ground" options={GROUNDS} value={ground} onPick={setGround} /></header>
      <main>
        <Part letter="Α" name="Point"><div className="part__beads">{(['pearl', 'ember', 'lagoon', 'ink', 'rose', 'aurora'] as const).map(p => <Bead key={p} colors={colorsOf(p)} />)}</div></Part>
        <Part letter="Β" name="Slab"><Slab>Meet it</Slab></Part>
        <Part letter="Γ" name="Frame"><Frame>Install</Frame></Part>
        <Part letter="Δ" name="Line"><div className="part__line"><Words label="Ring" options={[{ value: 'state', label: 'State' }, { value: 'emotion', label: 'Emotion' }] as const} value={ring} onPick={setRing} /><Rule label="Flow" value={flow} onChange={setFlow} /></div></Part>
        <Part letter="Ε" name="Circle" wide><div className="part__dial">{ring === 'state' ? <Dial key="s" label="State" options={names(states)} value={state} onPick={setState} voice /> : <Dial key="e" label="Emotion" options={names(emotions)} value={emotion} onPick={setEmotion} voice />}<div className="part__marble"><TalkingMarble palette={mine} state={state} emotion={ring === 'emotion' ? emotion : undefined} level={level} decorative /></div></div></Part>
        <Part letter="Ζ" name="Colour"><Disc colors={mine} onChange={setMine} /></Part>
        <Part letter="Η" name="Flute"><div className="flute rows" data-flute>{[['prompt', 'Prompt', 'For any AI'], ['react', 'React', INSTALL]].map(([id, n, say]) => <button key={id} type="button" onClick={() => copy(id!, say!)}><em>{n}</em><small>{say}</small><b>{done === id ? 'Copied' : 'Copy'}</b></button>)}</div></Part>
      </main>
    </div></>;
}
createRoot(document.getElementById('root')!).render(<Parts />);
