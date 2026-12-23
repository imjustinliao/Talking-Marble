// The special edition's own page: the seeing-stone close up, telling its story until you take over, then how to have one.
import { StrictMode, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PalantirMarble } from 'talking-marble/palantir';
import { INSTALL, PALANTIR_CODE, palantirPrompt } from '../parts/code';
import { createFilm, slotIn, talks, type Film } from '../parts/film';
import { Nav } from '../parts/Nav';
import { Dial, Slab, useSmall, useTour, Words } from '../parts/parts';
import { Rows } from '../parts/Rows';
import { createStore } from '../parts/store';
import { ON_DIAL, PALANTIR_LINES, TOUR } from '../presets';
import { useSimulatedLevel } from '../simulated';
import '../parts/parts.css';
import '../parts/scenes.css';
import './palantir.css';

const RINGS = [{ value: 'state', label: 'State' }, { value: 'emotion', label: 'Emotion' }] as const;
const stone = createStore({ scene: 0, state: 'idle', emotion: 'none', touring: true });

function Stone() {
  const { state, emotion } = stone.use(), level = useSimulatedLevel(talks(state));
  return <div className="marble" data-marble="palantir" data-testid="palantir"><PalantirMarble state={state} emotion={emotion === 'none' ? undefined : emotion} level={level} watch label="Palantir" /></div>;
}

function Page() {
  const root = useRef<HTMLDivElement>(null), sky = useRef<HTMLCanvasElement>(null), [film, setFilm] = useState<Film | null>(null), [ring, setRing] = useState<'state' | 'emotion'>('state'), s = stone.use(), small = useSmall();
  useLayoutEffect(() => {
    const f = createFilm(root.current!, sky.current!, {
      hash: ['', 'install'], place: () => 'palantir', marbles: { palantir: n => slotIn(root.current!, n ? 'get' : 'stone') },
      lamp: () => ({ id: 'palantir', colors: ['#ff5a1e', '#ff2a08'] }), state: () => stone.get().state, enter: scene => stone.set({ scene }),
    });
    setFilm(f); return () => f.stop();
  }, []);
  useTour(s.touring && s.scene === 0, TOUR, s.state, state => stone.set({ state }), s.state === 'idle' ? 2600 : 5200);
  return <>
    <canvas ref={sky} className="sky" aria-hidden="true" />
    <div ref={root} className="root">
      <div className="plan" />
      <Nav at="palantir" />
      <main>
        <Stone />
        <section className="scene stone" data-scene aria-label="Palantir">
          <div className="centre" data-in="0"><Dial key={ring} label={ring === 'state' ? 'State' : 'Emotion'} options={ON_DIAL[ring]} value={s[ring]} onPick={v => stone.set({ [ring]: v, touring: false })} voice={talks(s.state)} turns={small} tours={s.touring}><i data-slot="stone" /></Dial></div>
          <div className="under" data-in="2"><Words label="The dial shows" options={RINGS} value={ring} onPick={r => { stone.set({ touring: false }); setRing(r); }} /></div>
          <div className="foot"><h1 data-in="1">Palantir</h1><div className="stone__say" data-in="3"><p key={s.state} aria-live="polite">{PALANTIR_LINES[s.state]}</p><Slab onClick={() => film?.pager.go(1)}>Install</Slab></div></div>
        </section>
        <section className="scene get" data-scene aria-label="Install">
          <i className="slot" data-slot="get" /><div className="foot"><h2 data-in="0">Install</h2></div>
          <Rows rows={[['Prompt', 'For Claude, Cursor or any AI', palantirPrompt], ['React', <code key="c">{INSTALL}</code>, PALANTIR_CODE.react], ['HTML', 'One tag, no build', PALANTIR_CODE.html]]} />
          <p className="fine" data-in="2">A fan-made tribute to the seeing-stones of Middle-earth. Not affiliated with or endorsed by the Tolkien Estate, Middle-earth Enterprises, Warner Bros. or Palantir Technologies.</p>
        </section>
      </main>
    </div>
  </>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>);
