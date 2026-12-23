// The special edition's own page: the seeing-stone close up, telling its story until you take over, then how to have one.
import { StrictMode, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PalantirMarble } from 'talking-marble/palantir';
import { PALANTIR_WAYS } from '../parts/code';
import { createFilm, slotIn, talks, type Film } from '../parts/film';
import { Nav } from '../parts/Nav';
import { Clock } from '../parts/Clock';
import { Slab, useSmall } from '../parts/parts';
import { createStore } from '../parts/store';
import { PlayButton, Player, useFilm } from '../parts/Player';
import { useWays, WayRows, WaySheet } from '../parts/Ways';
import { PALANTIR_LINES } from '../presets';
import { useSimulatedLevel } from '../simulated';
import '../parts/parts.css';
import '../parts/scenes.css';
import './palantir.css';

const stone = createStore({ scene: 0, state: 'idle', emotion: 'none' });

function Stone() {
  const { state, emotion } = stone.use(), level = useSimulatedLevel(talks(state));
  return <div className="marble" data-marble="palantir" data-testid="palantir"><PalantirMarble state={state} emotion={emotion === 'none' ? undefined : emotion} level={level} watch label="Palantir" /></div>;
}

function Page() {
  const root = useRef<HTMLDivElement>(null), sky = useRef<HTMLCanvasElement>(null), [stage, setStage] = useState<Film | null>(null), s = stone.use(), small = useSmall(), use = useWays(PALANTIR_WAYS), film = useFilm();
  useLayoutEffect(() => {
    const f = createFilm(root.current!, sky.current!, {
      hash: ['', 'install'], place: () => 'palantir', marbles: { palantir: n => slotIn(root.current!, n ? 'get' : 'stone') },
      lamp: () => ({ id: 'palantir', colors: ['#ff5a1e', '#ff2a08'] }), state: () => stone.get().state, enter: scene => stone.set({ scene }),
    });
    setStage(f); return () => f.stop();
  }, []);
  return <>
    <canvas ref={sky} className="sky" aria-hidden="true" />
    <div ref={root} className="root">
      <div className="plan" />
      <Nav at="palantir" />
      <main>
        <Stone />
        <section className="scene stone" data-scene aria-label="Palantir">
          <div className="centre" data-in="0"><Clock slot="stone" state={s.state} emotion={s.emotion} set={stone.set} sweeps={s.scene === 0} turns={small} /></div>
          <div className="foot"><div className="name"><h1 data-in="1">Palantir</h1><div data-in="2"><PlayButton film={film} id="palantir" /></div></div><div className="stone__say" data-in="3"><p key={s.state} aria-live="polite">{PALANTIR_LINES[s.state]}</p><Slab onClick={() => stage?.pager.go(1)}>Install</Slab></div></div>
        </section>
        <section className="scene get" data-scene aria-label="Install">
          <i className="slot" data-slot="get" /><div className="foot"><h2 data-in="0">Install</h2></div>
          <WayRows use={use} />
          <p className="fine" data-in="2">A fan-made tribute to the seeing-stones of Middle-earth. Not affiliated with or endorsed by the Tolkien Estate, Middle-earth Enterprises, Warner Bros. or Palantir Technologies.</p>
        </section>
      </main>
    </div>
    <WaySheet use={use} /><Player film={film} />
  </>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>);
