// The page: five places, and the marble going from one to the next.
import { lazy, StrictMode, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { emotions, states, TalkingMarble, type PaletteName } from 'talking-marble';
import { htmlCode, INSTALL, promptText, reactCode } from '../home/code';
import { calm } from '../kit/tick';
import { BUILT_INS, colorsOf, paletteLabel, type Colors } from '../palettes';
import { useSimulatedLevel } from '../simulated';
import { hexToLch, lchToHex } from '../stone/worlds';
import { Speech } from './Speech';
import { Bead, Dial, Disc, Frame, Rule, Slab, useCopy, Words, type Option } from './parts';
import { Parts } from './Sheet';
import { createStage, CREATE, GET, HOME, MARBLES, PALANTIR, ui, type Stage } from './stage';
import './parts.css';
import './scenes.css';

const Palantir = lazy(() => import('talking-marble/palantir').then(m => ({ default: m.PalantirMarble })));
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
export const STATES: Option<string>[] = Object.keys(states).map(s => ({ value: s, label: cap(s) }));
export const EMOTIONS: Option<string>[] = [{ value: 'none', label: 'None' }, ...Object.keys(emotions).map(s => ({ value: s, label: cap(s) }))];
const NAV = [[MARBLES, 'Marbles'], [CREATE, 'Create'], [GET, 'Install'], [PALANTIR, 'Palantir']] as const;
const HERO = [['listening', 4200], ['thinking', 3000], ['speaking', 6000]] as const;
const useMedia = (q: string) => { const [on, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]); return on; };

/** The colours it wears, on their way from the last ones to these: pigment, not a switch. */
function useWorn(goal: Colors, atOnce: boolean) {
  const [worn, setWorn] = useState(goal), now = useRef(goal);
  useEffect(() => {
    if (atOnce || calm()) { now.current = goal; setWorn(goal); return; }
    const from = now.current.map(hexToLch), to = goal.map(hexToLch), t0 = performance.now(); let id = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 1000), e = k * k * (3 - 2 * k), next = k >= 1 ? goal : from.map((a, i) => { const b = to[i]!, ax = Math.cos(a[2] * Math.PI / 180) * a[1], ay = Math.sin(a[2] * Math.PI / 180) * a[1], bx = Math.cos(b[2] * Math.PI / 180) * b[1], by = Math.sin(b[2] * Math.PI / 180) * b[1], x = ax + (bx - ax) * e, y = ay + (by - ay) * e; return lchToHex([a[0] + (b[0] - a[0]) * e, Math.hypot(x, y), (Math.atan2(y, x) * 180) / Math.PI]); }) as Colors;
      now.current = next; setWorn(next); if (k < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [goal.join(), atOnce]);
  return worn;
}
function One() {
  const s = ui.use(), own = s.scene === CREATE || s.scene === GET, goal = own ? s.mine : colorsOf(s.lead), worn = useWorn(goal, own && s.mixing);
  const state = s.scene === HOME ? s.hero : s.scene === MARBLES ? s.state : s.scene === CREATE ? 'speaking' : 'listening', level = useSimulatedLevel((state === 'speaking' || state === 'listening') && s.scene !== PALANTIR);
  useLayoutEffect(() => { const r = document.documentElement.style; worn.forEach((c, i) => r.setProperty(`--p${i}`, c)); }, [worn]);
  const presets = own ? { speaking: s.look, listening: s.look } : undefined;
  return <div className="marble" data-marble="one"><TalkingMarble palette={worn} state={state} emotion={s.scene === MARBLES && s.emotion !== 'none' ? s.emotion : undefined} level={level} presets={presets} decorative /></div>;
}
function Globe() {
  const s = ui.use(), on = s.scene === PALANTIR, [near, setNear] = useState(false), level = useSimulatedLevel(on && (s.night === 'speaking' || s.night === 'listening'));
  useEffect(() => { if (s.scene >= GET) setNear(true); }, [s.scene]);
  return <div className="marble" data-marble="palantir">{near && <Suspense fallback={null}><Palantir state={s.night} emotion={s.nightEmotion !== 'none' ? s.nightEmotion : undefined} level={level} watch decorative /></Suspense>}</div>;
}

function anyColors(): Colors {
  const h = Math.random() * 360, gap = [40, 90, 130, 180][Math.floor(Math.random() * 4)]!, r = (a: number, b: number) => a + Math.random() * (b - a);
  return [lchToHex([r(0.95, 0.98), 0.015, h]), lchToHex([r(0.62, 0.74), r(0.14, 0.19), h]), lchToHex([r(0.4, 0.62), r(0.1, 0.15), h + gap]), lchToHex([r(0.82, 0.9), r(0.09, 0.14), h - gap * 0.6])];
}
const DIALS = [['speed', 'Flow', 4, 2], ['turbulence', 'Folds', 1, 0.5], ['glow', 'Glow', 1, 0.4]] as const;

function Page() {
  const root = useRef<HTMLDivElement>(null), sky = useRef<HTMLCanvasElement>(null), [stage, setStage] = useState<Stage | null>(null), s = ui.use(), phone = useMedia('(max-width: 52rem)'), [menu, setMenu] = useState(false), { done, copy } = useCopy();
  const [turn, setTurn] = useState<'state' | 'emotion'>('state'), [nightTurn, setNightTurn] = useState<'state' | 'emotion'>('state'), [mix, setMix] = useState<'colour' | 'motion'>('colour');
  useLayoutEffect(() => { const st = createStage(root.current!, sky.current!); setStage(st); return () => st.stop(); }, []);
  useEffect(() => { if (s.scene !== HOME || calm()) return; const i = HERO.findIndex(([h]) => h === s.hero), t = setTimeout(() => ui.set({ hero: HERO[(i + 1) % HERO.length]![0] }), HERO[i]![1]); return () => clearTimeout(t); }, [s.scene, s.hero]);
  const go = (n: number) => { setMenu(false); stage?.pager.go(n); };
  const yours = { palette: s.lead, colors: s.mine === colorsOf(s.lead) ? null : s.mine, look: s.look, feeling: null };
  const BOTH = [{ value: 'state', label: 'State' }, { value: 'emotion', label: 'Emotion' }] as const;
  const rows = [['prompt', 'Prompt', 'For Claude, Cursor or any AI', promptText(yours)], ['react', 'React', INSTALL, reactCode(yours)], ['html', 'HTML', 'One tag, no build', htmlCode(yours)]] as const;
  return <>
    <canvas ref={sky} className="sky" aria-hidden="true" />
    <div ref={root} className="root" data-ink={s.ink} data-foot={s.foot}>
      <div className="plan" />
      <One /><Globe />
      <section className="scene home" data-scene aria-label="Home">
        <Speech lips={() => stage?.lips() ?? null} /><i className="slot" data-slot="home" />
        <div className="foot"><h1 data-in="0">Talking<br />Marble</h1>
          <div className="home__say" data-in="1"><p>A living marble for your voice agent.</p><div className="pair"><Slab onClick={() => go(MARBLES)}>Meet it</Slab><Frame onClick={() => copy('i', INSTALL)} label="Copy install command">{done === 'i' ? 'Copied' : 'Install'}</Frame></div></div></div>
      </section>
      <section className="scene marbles" data-scene aria-label="Marbles">
        <div className="centre" data-in="0">{turn === 'state'
          ? <Dial key="s" label="State" options={STATES} value={s.state} onPick={state => ui.set({ state })} voice={s.state === 'speaking' || s.state === 'listening'} turns={phone}><i data-slot="marbles" /></Dial>
          : <Dial key="e" label="Emotion" options={EMOTIONS} value={s.emotion} onPick={emotion => ui.set({ emotion })} voice={s.state === 'speaking' || s.state === 'listening'} turns={phone}><i data-slot="marbles" /></Dial>}</div>
        <div className="under" data-in="2"><Words label="The dial shows" options={BOTH} value={turn} onPick={setTurn} /></div>
        <div className="foot"><h2 data-in="1">{paletteLabel(s.lead)}</h2>{phone && <Index onPick={id => stage?.lead(id)} />}{!phone && <div data-in="3"><Frame onClick={() => go(CREATE)}>Make it yours</Frame></div>}</div>
        {!phone && <Index onPick={id => stage?.lead(id)} />}
      </section>
      <section className="scene create" data-scene aria-label="Create">
        <div className="create__two" data-in="0"><i className="slot" data-slot="create" />{mix === 'colour' ? <Disc colors={s.mine} onChange={mine => ui.set({ mine, mixing: true })} /> : <div className="rules">{DIALS.map(([k, name, max, rest]) => <Rule key={k} label={name} max={max} value={s.look[k] ?? rest} onChange={v => ui.set({ look: { ...s.look, [k]: v } })} />)}</div>}</div>
        <div className="under" data-in="1"><Words label="What to change" options={[{ value: 'colour', label: 'Colour' }, { value: 'motion', label: 'Motion' }] as const} value={mix} onPick={setMix} /></div>
        <div className="foot"><h2 data-in="1">Create</h2><div className="pair" data-in="2"><Slab onClick={() => go(GET)}>Use it</Slab><Frame onClick={() => ui.set({ mine: anyColors(), mixing: false })}>Shuffle</Frame></div></div>
      </section>
      <section className="scene get" data-scene aria-label="Install">
        <i className="slot" data-slot="get" /><div className="foot"><h2 data-in="0">Install</h2></div>
        <div className="flute rows" data-flute data-in="1">{rows.map(([id, name, say, text]) => <button key={id} type="button" onClick={() => copy(id, text)}><em>{name}</em><small>{say === INSTALL ? <code>{say}</code> : say}</small><b aria-live="polite">{done === id ? 'Copied' : 'Copy'}</b></button>)}</div>
      </section>
      <section className="scene palantir" data-scene aria-label="Palantir">
        <div className="centre" data-in="0">{nightTurn === 'state'
          ? <Dial key="s" label="State" options={STATES} value={s.night} onPick={night => ui.set({ night })} voice={s.night === 'speaking'} turns={phone}><i data-slot="palantir" /></Dial>
          : <Dial key="e" label="Emotion" options={EMOTIONS} value={s.nightEmotion} onPick={nightEmotion => ui.set({ nightEmotion })} turns={phone}><i data-slot="palantir" /></Dial>}</div>
        <div className="under" data-in="2"><Words label="The dial shows" options={BOTH} value={nightTurn} onPick={setNightTurn} /></div>
        <div className="foot"><h2 data-in="1">Palantir</h2><div data-in="3"><Slab href="/palantir/">See it</Slab></div></div>
      </section>
      <header className="nav"><button type="button" className="nav__name" onClick={() => go(HOME)}>Talking Marble</button>
        <nav aria-label="Pages">{NAV.map(([n, name]) => <button key={n} type="button" aria-current={s.scene === n || undefined} onClick={() => go(n)}>{name}<Bead /></button>)}<a href="/docs/">Docs</a></nav>
        <button type="button" className="nav__menu" onClick={() => setMenu(true)}>Menu</button></header>
      {menu && <div className="menu" role="dialog" aria-label="Menu"><button type="button" className="menu__x" onClick={() => setMenu(false)}>Close</button>{[[HOME, 'Home'] as const, ...NAV].map(([n, name]) => <button key={n} type="button" onClick={() => go(n)}>{name}</button>)}<a href="/docs/">Docs</a></div>}
    </div>
  </>;
}
function Index({ onPick }: { onPick: (id: PaletteName) => void }) {
  const { lead } = ui.use();
  return <div className="index" role="radiogroup" aria-label="Marble" data-in="2">{BUILT_INS.map(id => <button key={id} type="button" role="radio" aria-checked={id === lead} onClick={() => onPick(id)}><span>{paletteLabel(id)}</span><Bead colors={colorsOf(id)} /></button>)}</div>;
}

const f = new URLSearchParams(location.search).get('f'); if (f) document.documentElement.style.setProperty('--display', `'${f}', serif`);
createRoot(document.getElementById('root')!).render(<StrictMode>{location.search.includes('parts') ? <Parts /> : <Page />}</StrictMode>);
