// The home page: five places, and the marble going from one to the next.
import { lazy, StrictMode, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { TalkingMarble } from 'talking-marble';
import { colorsOf, paletteLabel, type Colors } from '../palettes';
import { htmlCode, INSTALL, promptText, reactCode } from '../parts/code';
import { hexToLch, lchToHex } from '../parts/color';
import { talks } from '../parts/film';
import { Nav } from '../parts/Nav';
import { Dial, Disc, Frame, Index, Rule, Slab, useCopy, useSmall, useTour, Words } from '../parts/parts';
import { Rows } from '../parts/Rows';
import { calm } from '../parts/tick';
import { ON_DIAL, TOUR } from '../presets';
import { useSimulatedLevel } from '../simulated';
import { Speech } from './Speech';
import { createStage, CREATE, GET, HOME, MARBLES, PALANTIR, ui, type Stage } from './stage';
import '../parts/parts.css';
import '../parts/scenes.css';
import './home.css';

const Palantir = lazy(() => import('talking-marble/palantir').then(m => ({ default: m.PalantirMarble })));
const HERO = [['listening', 4200], ['thinking', 3000], ['speaking', 6000]] as const;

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
  const state = s.scene === HOME ? s.hero : s.scene === MARBLES ? s.state : s.scene === CREATE ? 'speaking' : 'listening', level = useSimulatedLevel(talks(state) && s.scene !== PALANTIR);
  useLayoutEffect(() => { const r = document.documentElement.style; worn.forEach((c, i) => r.setProperty(`--p${i}`, c)); }, [worn]);
  const presets = own ? { speaking: s.look, listening: s.look } : undefined;
  return <div className="marble" data-marble="one"><TalkingMarble palette={worn} state={state} emotion={s.scene === MARBLES && s.emotion !== 'none' ? s.emotion : undefined} level={level} presets={presets} decorative /></div>;
}
function Globe() {
  const s = ui.use(), on = s.scene === PALANTIR, [near, setNear] = useState(false), level = useSimulatedLevel(on && talks(s.night));
  useEffect(() => { if (s.scene >= GET) setNear(true); }, [s.scene]);
  return <div className="marble" data-marble="palantir">{near && <Suspense fallback={null}><Palantir state={s.night} emotion={s.nightEmotion !== 'none' ? s.nightEmotion : undefined} level={level} watch decorative /></Suspense>}</div>;
}

function anyColors(): Colors {
  const h = Math.random() * 360, gap = [40, 90, 130, 180][Math.floor(Math.random() * 4)]!, r = (a: number, b: number) => a + Math.random() * (b - a);
  return [lchToHex([r(0.95, 0.98), 0.015, h]), lchToHex([r(0.62, 0.74), r(0.14, 0.19), h]), lchToHex([r(0.4, 0.62), r(0.1, 0.15), h + gap]), lchToHex([r(0.82, 0.9), r(0.09, 0.14), h - gap * 0.6])];
}
const DIALS = [['speed', 'Flow', 4, 2], ['turbulence', 'Folds', 1, 0.5], ['glow', 'Glow', 1, 0.4]] as const;

type Ring = keyof typeof ON_DIAL;
const RINGS = [{ value: 'state', label: 'State' }, { value: 'emotion', label: 'Emotion' }] as const, KNOBS = [{ value: 'colour', label: 'Colour' }, { value: 'motion', label: 'Motion' }] as const;

function Page() {
  const root = useRef<HTMLDivElement>(null), sky = useRef<HTMLCanvasElement>(null), [stage, setStage] = useState<Stage | null>(null), s = ui.use(), small = useSmall(), { done, copy } = useCopy();
  const [ring, setRing] = useState<Ring>('state'), [night, setNight] = useState<Ring>('state'), [mix, setMix] = useState<'colour' | 'motion'>('colour');
  useLayoutEffect(() => { const st = createStage(root.current!, sky.current!); setStage(st); return () => st.stop(); }, []);
  useEffect(() => { if (s.scene !== HOME || calm()) return; const i = HERO.findIndex(([h]) => h === s.hero), t = setTimeout(() => ui.set({ hero: HERO[(i + 1) % HERO.length]![0] }), HERO[i]![1]); return () => clearTimeout(t); }, [s.scene, s.hero]);
  useTour(s.scene === MARBLES && s.tour, TOUR, s.state, state => ui.set({ state }), 3600);
  useTour(s.scene === PALANTIR && s.nightTour, TOUR, s.night, night => ui.set({ night }), 4400);
  const go = (n: number) => stage?.pager.go(n), index = <Index value={s.lead} onPick={id => stage?.lead(id)} />;
  const yours = { palette: s.lead, colors: s.mine === colorsOf(s.lead) ? null : s.mine, look: s.look };
  return <>
    <canvas ref={sky} className="sky" aria-hidden="true" />
    <div ref={root} className="root">
      <div className="plan" />
      <One /><Globe />
      <Nav at={['', 'marbles', 'create', 'install', 'palantir'][s.scene]!} onGo={go} />
      <main>
        <section className="scene home" data-scene aria-label="Home">
          <Speech lips={() => stage?.lips() ?? null} /><i className="slot" data-slot="home" />
          <div className="foot"><h1 data-in="0">Talking<br />Marble</h1>
            <div className="home__say" data-in="1"><p>A living marble for your voice agent.</p><div className="pair"><Slab onClick={() => go(MARBLES)}>Meet it</Slab><Frame onClick={() => copy('i', INSTALL)} label="Copy the install command">{done === 'i' ? 'Copied' : 'Install'}</Frame></div></div></div>
        </section>
        <section className="scene marbles" data-scene aria-label="Marbles">
          <div className="centre" data-in="0"><Dial key={ring} label={ring === 'state' ? 'State' : 'Emotion'} options={ON_DIAL[ring]} value={s[ring]} onPick={v => ui.set({ [ring]: v, tour: false })} voice={talks(s.state)} turns={small} tours={s.tour}><i data-slot="marbles" /></Dial></div>
          <div className="under" data-in="2"><Words label="The dial shows" options={RINGS} value={ring} onPick={r => { ui.set({ tour: false }); setRing(r); }} /></div>
          <div className="foot"><h2 data-in="1" aria-live="polite">{paletteLabel(s.lead)}</h2>{small ? index : <div data-in="3"><Frame onClick={() => go(CREATE)}>Make it yours</Frame></div>}</div>
          {!small && index}
        </section>
        <section className="scene create" data-scene aria-label="Create">
          <div className="create__two" data-in="0"><i className="slot" data-slot="create" />{mix === 'colour' ? <Disc colors={s.mine} onChange={mine => ui.set({ mine, mixing: true })} /> : <div className="rules">{DIALS.map(([k, name, max, rest]) => <Rule key={k} label={name} max={max} value={s.look[k] ?? rest} onChange={v => ui.set({ look: { ...s.look, [k]: v } })} />)}</div>}</div>
          <div className="under" data-in="1"><Words label="What to change" options={KNOBS} value={mix} onPick={setMix} /></div>
          <div className="foot"><h2 data-in="1">Create</h2><div className="pair" data-in="2"><Slab onClick={() => go(GET)}>Use it</Slab><Frame onClick={() => ui.set({ mine: anyColors(), mixing: false })}>Shuffle</Frame></div></div>
        </section>
        <section className="scene get" data-scene aria-label="Install">
          <i className="slot" data-slot="get" /><div className="foot"><h2 data-in="0">Install</h2></div>
          <Rows rows={[['Prompt', 'For Claude, Cursor or any AI', promptText(yours)], ['React', <code key="c">{INSTALL}</code>, reactCode(yours)], ['HTML', 'One tag, no build', htmlCode(yours)]]} />
        </section>
        <section className="scene palantir" data-scene aria-label="Palantir">
          <div className="centre" data-in="0"><Dial key={night} label={night === 'state' ? 'State' : 'Emotion'} options={ON_DIAL[night]} value={night === 'state' ? s.night : s.nightEmotion} onPick={v => ui.set({ [night === 'state' ? 'night' : 'nightEmotion']: v, nightTour: false })} voice={talks(s.night)} turns={small} tours={s.nightTour}><i data-slot="palantir" /></Dial></div>
          <div className="under" data-in="2"><Words label="The dial shows" options={RINGS} value={night} onPick={r => { ui.set({ nightTour: false }); setNight(r); }} /></div>
          <div className="foot"><h2 data-in="1">Palantir</h2><div data-in="3"><Slab href="/palantir/">See it</Slab></div></div>
        </section>
      </main>
    </div>
  </>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>);
