import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../kit/kit.css';
import './home.css';
import { FEELINGS, Field, STATE_CHOICES } from '../kit/choices';
import { Button, Copy, Switch, useMedia } from '../kit/kit';
import { Foot, GITHUB, PALANTIR as PALANTIR_PAGE } from '../kit/Page';
import { GitHubIcon } from '../kit/icons';
import { paletteLabel } from '../palettes';
import { PALANTIR_LINES } from '../presets';
import { INSTALL } from './code';
import { Create } from './Create';
import { Customize } from './Customize';
import { Guide } from './Guide';
import { Lens } from './Lens';
import { Marbles, useHero } from './Marbles';
import { BUILT_INS, CREATE, CUSTOMIZE, SCENES, ui } from './scenes';
import { createStage, type Stage } from './stage';

const named = () => Math.max(0, SCENES.findIndex(x => `#${x.id}` === location.hash));
const FIRST = named();
ui.set({ scene: FIRST });
const NAV = SCENES.map((s, i) => ({ value: String(i), label: s.name }));
const DOES = [['listening', 'It listens.'], ['thinking', 'It thinks.'], ['speaking', 'It speaks.']] as const;

/** The marble is the dot of the i, so the word is set in two pieces around it. */
function Home({ stage }: { stage: Stage | null }) {
  const { hero } = ui.use();
  return <>
    <h1 className="giant"><span className="sr">Talking Marble</span><span className="title" aria-hidden="true" data-in="0" data-glass="type">Talk<span className="giant__i">ı<i data-slot="home" /></span>ng<br />Marble</span></h1>
    <div className="intro" data-read>
      <p className="lead" data-in="1">A living marble for your voice agent.</p>
      <p className="does" data-in="2">{DOES.map(([s, w]) => <span key={s} data-on={s === hero || undefined}>{w}</span>)}</p>
      <div className="row" data-in="3"><Button lit onClick={() => stage?.pager.go(CREATE)}>Make yours</Button><Copy text={INSTALL} what="install command">Install</Copy></div>
    </div>
  </>;
}

function Choose({ stage }: { stage: Stage | null }) {
  return <>
    <h2 className="title" data-in="0" data-glass="type">Six marbles</h2>
    <div className="picks">
      {BUILT_INS.map((id, i) => (
        <button key={id} type="button" className="pick" style={{ '--i': i } as React.CSSProperties} aria-label={`Choose ${paletteLabel(id)}`}
          onClick={() => { stage?.lead(id); stage?.pager.go(CUSTOMIZE); }} onPointerEnter={e => { if (e.pointerType !== 'touch') ui.set({ over: id }); }} onPointerLeave={() => ui.set({ over: null })}
          onFocus={e => { if (e.currentTarget.matches(':focus-visible')) ui.set({ over: id }); }} onBlur={() => ui.set({ over: null })}>
          <i data-slot={`pick-${i}`} /><span data-in={i + 1} data-read>{paletteLabel(id)}</span>
        </button>
      ))}
    </div>
  </>;
}

function Night() {
  const { night, nightFeeling } = ui.use();
  return <>
    <div className="side" data-read>
      <p className="kind" data-in="0">Special edition</p>
      <h2 className="title" data-in="0" data-glass="type">Palantir</h2>
      <p className="lead" data-in="1" aria-live="polite">{PALANTIR_LINES[night]}</p>
      <Field name="State" n={2}><Switch label="Palantir state" wheel options={STATE_CHOICES} value={night} onPick={v => ui.set({ night: v })} /></Field>
      <Field name="Emotion" n={3}><Switch label="Palantir emotion" wheel options={FEELINGS} value={nightFeeling} onPick={v => ui.set({ nightFeeling: v })} /></Field>
      <div className="row" data-in="4"><Button lit href={PALANTIR_PAGE}>Get it</Button></div>
    </div>
    <div className="show"><i className="show__marble" data-slot="palantir" /></div>
    <div className="under" data-in="5" data-read><Foot /></div>
  </>;
}

const VIEWS = [Home, Choose, Customize, Create, Guide, Night];

function App() {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), [stage, setStage] = useState<Stage | null>(null);
  const { scene, moving } = ui.use(), phone = useMedia('(max-width: 40rem)'); useHero();
  useEffect(() => {
    const s = createStage(root.current!, canvas.current!, FIRST); setStage(s);
    return () => s.stop();
  }, []);
  // The address names the scene, so a link can point at one and Back works as anywhere else.
  useEffect(() => { const hash = scene ? `#${SCENES[scene]!.id}` : ' '; if (location.hash !== hash.trim()) history.replaceState(null, '', scene ? hash : location.pathname); }, [scene]);
  useEffect(() => {
    if (!stage) return; const on = () => stage.pager.go(named());
    addEventListener('hashchange', on); return () => removeEventListener('hashchange', on);
  }, [stage]);
  return (
    <div ref={root} className="home" data-moving={stage ? moving : undefined}>
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); root.current!.querySelector<HTMLElement>('main')!.focus(); }}>Skip to content</a>
      <canvas ref={canvas} className="stone" aria-hidden="true" />
      <header className="top">
        <a className="brand" href="#home" onClick={e => { e.preventDefault(); stage?.pager.go(0); }}>Talking Marble</a>
        <Button round href={GITHUB} label="GitHub" icon={<GitHubIcon />} className="top__link" />
      </header>
      <nav className="nav" aria-label="Scenes"><Switch key={String(phone)} wheel={phone} label="Scene" options={NAV} value={String(scene)} onPick={v => stage?.pager.go(+v)} /></nav>
      <Marbles />
      <main id="main" tabIndex={-1}>
        {SCENES.map((s, i) => { const View = VIEWS[i]!; return <section key={s.id} className={`scene scene--${s.id}`} data-scene={i} aria-label={s.name}><View stage={stage} /></section>; })}
      </main>
      <Lens stage={stage} />
      <span className="sr" aria-live="polite">{SCENES[scene]!.name}</span>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
