import { StrictMode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { resolveState, type OrbPreset } from 'talking-marble';
import { CopyButton } from '../components/CopyButton';
import { highlight } from '../components/Highlight';
import { BUILT_INS, colorsOf, paletteLabel, type Colors } from '../palettes';
import { EMOTION_PICKS, PALANTIR_LINES, STATES, STATE_PICKS } from '../presets';
import { ColorPicker } from '../ui/ColorPicker';
import { BookIcon, EyeIcon, GitHubIcon, PauseIcon, PlayIcon, ResetIcon, XIcon } from '../ui/icons';
import { Choose } from './Choose';
import { Dock, Options, nameOf } from './Dock';
import { Run } from './Run';
import { World, type Role } from '../world/World';
import { travel, type Cast, type Scene } from '../world/stage';
import { SCENES, type SceneId } from '../world/views';
import { INSTALL, htmlCode, promptText, reactCode, type Made } from './code';
import '../styles/base.css';
import '../styles/home.css';

const base = import.meta.env.BASE_URL;
const GITHUB = 'https://github.com/imjustinliao/Talking-Marble';
const NAMES = BUILT_INS.map(paletteLabel);

/** What it does in each state, for people. */
const SAYS: Record<string, string> = {
  idle: 'At rest. Its colours drift, slowly.',
  connecting: 'A slow whirlpool, and a steady beat, while the line opens.',
  listening: 'You talk, and it leans in. Long, slow swells follow your voice.',
  thinking: 'The colours wind up and fold faster while it works something out.',
  searching: 'It looks outward, ring after ring, until it finds the answer.',
  speaking: 'Its voice leaves the marble and runs through the stone.',
  error: 'Something went wrong. A hard beat, and a short shake.',
};
/** A turn of conversation, which it plays by itself until you choose. */
const TURN = ['listening', 'thinking', 'searching', 'speaking'];
const BEAT_MS = 3600;
const lineOf = (feeling: string | null) => STATES.find(s => s.name === feeling)?.line ?? 'Just the state, nothing added.';
/** The four dials: plain names for the parameters that change a marble the most. */
const DIALS = [
  { key: 'speed', label: 'Flow', min: 0.2, max: 3 }, { key: 'turbulence', label: 'Folds', min: 0, max: 1 },
  { key: 'veins', label: 'Ribbons', min: 0, max: 1 }, { key: 'glow', label: 'Glow', min: 0, max: 1 },
];
const REST = resolveState('idle') as unknown as Record<string, number>;
const COLOURS = ['Body', 'First', 'Second', 'Third'];
/** A row of choices in one piece of glass; the chosen one is a bright bead that slides between them. */
function Pick<T extends string>({ label, options, value, onPick, className = '' }: { label: string; options: { id: T; label: string }[]; value: T; onPick: (v: T) => void; className?: string }) {
  const row = useRef<HTMLDivElement>(null);
  const [bead, setBead] = useState<CSSProperties>({ opacity: 0 });
  useEffect(() => {
    const el = row.current!;
    const move = () => { const on = el.querySelector<HTMLElement>('[aria-pressed="true"]'); setBead(on ? { transform: `translateX(${on.offsetLeft}px)`, width: on.offsetWidth } : { opacity: 0 }); };
    move();
    const o = new ResizeObserver(move); o.observe(el);
    return () => o.disconnect();
  }, [value]);
  return (
    <div className={`pick ${className}`} data-glass="" role="group" aria-label={label} ref={row}>
      <span className="pick__bead" style={bead} aria-hidden="true" />
      {options.map(o => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onPick(o.id)}>{o.label}</button>)}
    </div>
  );
}

/** A shot: words behind the marble (`back`), and everything in front of it. */
function Shot({ id, now, back, children, label }: { id: SceneId; now: SceneId; back?: ReactNode; children: ReactNode; label: string }) {
  return (
    <section id={id} className={`shot shot--${id}`} aria-label={label} inert={id !== now}>
      {back && <div className="pane pane--back">{back}</div>}
      <div className="pane pane--front">{children}</div>
    </section>
  );
}

function Home() {
  const [scene, setScene] = useState<Scene>({ shot: 'top', six: false, home: true, palantir: false, dark: false, live: true });
  const [chosen, setChosen] = useState(0);
  const [custom, setCustom] = useState<Colors | null>(null);
  const [look, setLook] = useState<Record<string, number>>({});
  const [feeling, setFeeling] = useState<string | null>(null);
  const [doing, setDoing] = useState('listening'); // what the marble is doing
  const [playing, setPlaying] = useState(true); // by itself, until you choose
  const [eye, setEye] = useState('speaking');
  const [eyeFeeling, setEyeFeeling] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [way, setWay] = useState<'ai' | 'react' | 'web'>('ai');
  const { shot } = scene;

  const colors = useMemo(() => BUILT_INS.map((id, i) => (custom && i === chosen ? custom : colorsOf(id))), [custom, chosen]);
  const mine = colors[chosen]!;
  // What the marble is doing: the page's story, until the visitor changes it.
  const hero = useMemo<Role>(() => {
    const own = shot === 'create' || shot === 'guide';
    const state = shot === 'styles' || shot === 'palantir' ? 'idle' : shot === 'talk' || !playing ? doing : 'speaking';
    const presets: Record<string, OrbPreset> | undefined = Object.keys(look).length ? { [state]: look } : undefined;
    return { state, emotion: own || shot === 'talk' ? feeling : null, presets, talks: state === 'speaking' || state === 'listening' };
  }, [shot, playing, doing, look, feeling]);
  const cast = useMemo<Cast>(() => ({
    chosen, state: doing, colors, paused, palantirInks: ['#9c1203', '#ff5c08', '#ffd27a'],
    talking: hero.state === 'speaking' ? 1 : hero.state === 'listening' ? 0.45 : 0,
    palantirTalking: eye === 'speaking' ? 1 : eye === 'listening' ? 0.5 : 0.22,
  }), [chosen, doing, colors, paused, hero.state, eye]);
  const made: Made = { palette: BUILT_INS[chosen]!, colors: custom, look, feeling };

  // A link to one scene opens there; the address follows the scenes, so any of them can be shared.
  useLayoutEffect(() => { const id = location.hash.slice(1) as SceneId; if (SCENES.includes(id)) travel(id); }, []);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } history.replaceState(null, '', shot === 'top' ? location.pathname : `#${shot}`); }, [shot]);
  useEffect(() => { document.documentElement.dataset.shot = shot; }, [shot]);
  useEffect(() => { document.documentElement.classList.toggle('night', scene.dark); }, [scene.dark]); // the ink turns when the light does
  const pick = useCallback((i: number) => {
    setChosen(i); setCustom(null);
    setTimeout(() => travel('create'), 380); // a breath to see it take, then straight to it
  }, []);
  const act = useCallback((s: string) => { setPlaying(false); setDoing(s); }, []);
  // The conversation, a turn at a time, while you watch it.
  useEffect(() => {
    if (!playing || paused || shot !== 'talk') return;
    const id = setInterval(() => { if (!document.hidden) setDoing(d => TURN[(TURN.indexOf(d) + 1) % TURN.length]!); }, BEAT_MS);
    return () => clearInterval(id);
  }, [playing, paused, shot]);
  const talk = useCallback(() => act(hero.state === 'speaking' ? 'idle' : 'speaking'), [act, hero.state]);
  // A link to a scene takes the camera there.
  const go = (e: React.MouseEvent<HTMLAnchorElement>) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); travel(e.currentTarget.hash.slice(1) as SceneId); };
  const tint = { '--m0': mine[0], '--m1': mine[1], '--m2': mine[2], '--m3': mine[3] } as CSSProperties;

  return (
    <div className="page" style={tint}>
      <a className="skip" href="#main">Skip to content</a>
      <World scene={scene} cast={cast} hero={hero} palantirState={eye} palantirEmotion={eyeFeeling} names={NAMES} onScene={setScene} onPick={pick} onHero={talk} />

      <header className="top">
        <a className="top__name" href="#top" onClick={go}>Talking Marble</a>
        <a className="btn btn--solid" href="#guide" onClick={go}>Get it</a>
        <button type="button" className="still" data-glass="" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Play the motion' : 'Pause the motion'}>{paused ? <PlayIcon /> : <PauseIcon />}</button>
      </header>
      <Run shot={shot} />
      <Choose on={shot === 'styles'} names={NAMES} />

      <main id="main" tabIndex={-1}>
        <Shot now={shot} id="top" label="Talking Marble" back={<h1 className="title"><span>Talking</span> <span>Marble</span></h1>}>
          <div className="intro">
            <p className="lede">A living marble for anything you build that talks.</p>
            <p className="intro__hint" aria-hidden="true">Scroll</p>
          </div>
        </Shot>

        <Shot now={shot} id="talk" label="What your agent is doing"
          back={STATE_PICKS.map(w => <p key={w} className="word" data-on={w === doing} aria-hidden="true">{nameOf(w)}</p>)}>
          <div className="talk">
            <h2 className="talk__title">You always know what it’s doing.</h2>
            <div className="talk__below">
              <p className="talk__says">{STATE_PICKS.map(w => <span key={w} data-on={w === doing} aria-hidden={w !== doing}>{SAYS[w]}</span>)}</p>
              <Dock label="The marble" here={shot === 'talk'} groups={[
                { id: 'state', label: 'State', now: nameOf(doing), panel: <Options options={STATE_PICKS} value={doing} onPick={act} /> },
                { id: 'feeling', label: 'Feeling', now: nameOf(feeling), panel: <Options options={EMOTION_PICKS} value={feeling} onPick={setFeeling} line={lineOf(feeling)} /> },
              ]} />
            </div>
          </div>
        </Shot>

        <Shot now={shot} id="styles" label="Styles">
          <h2 className="styles">Six, straight from the ground.</h2>
          <span className="drop styles__tap" aria-hidden="true"><b>Tap one</b></span>
          <p className="sr-only" aria-live="polite">{custom ? 'Yours' : NAMES[chosen]}</p>
        </Shot>

        <Shot now={shot} id="create" label="Create your own">
          <div className="create">
            <h2>Now make it yours.</h2>
            <Dock label="Your marble" here={shot === 'create'} groups={[
              { id: 'state', label: 'State', now: nameOf(hero.state), panel: <Options options={STATE_PICKS} value={hero.state} onPick={act} line={SAYS[hero.state]} /> },
              { id: 'feeling', label: 'Feeling', now: nameOf(feeling), panel: <Options options={EMOTION_PICKS} value={feeling} onPick={setFeeling} line={lineOf(feeling)} /> },
              { id: 'colours', label: 'Colours', now: <span className="dots" aria-hidden="true">{mine.map((c, i) => <i key={i} style={{ background: c }} />)}</span>,
                panel: <ColorPicker labels={COLOURS} values={mine} onChange={(i, hex) => { const next = [...mine] as Colors; next[i] = hex; setCustom(next); }} /> },
              { id: 'motion', label: 'Motion', now: Object.keys(look).length ? 'Yours' : 'Natural', panel: DIALS.map(d => {
                const v = look[d.key] ?? REST[d.key]!;
                return (
                  <label key={d.key} className="dial"><span>{d.label}</span>
                    <input type="range" min={d.min} max={d.max} step={0.01} value={v} style={{ '--at': `${((v - d.min) / (d.max - d.min)) * 100}%` } as CSSProperties}
                      onChange={e => setLook(l => ({ ...l, [d.key]: +e.target.value }))} />
                  </label>
                );
              }) },
            ]}>
              <a className="btn btn--solid" href="#guide" onClick={go}>Use it</a>
              {(custom || feeling || Object.keys(look).length > 0) && <button type="button" className="btn btn--round" aria-label="Start over" title="Start over" onClick={() => { setCustom(null); setLook({}); setFeeling(null); }}><ResetIcon /></button>}
            </Dock>
          </div>
        </Shot>

        <Shot now={shot} id="guide" label="Guide">
          <div className="guide">
            <h2>Put it in what you’re building.</h2>
            <div className="row">
              <Pick label="How you build" options={[{ id: 'ai', label: 'AI' }, { id: 'react', label: 'React' }, { id: 'web', label: 'HTML' }]} value={way} onPick={setWay} />
              <CopyButton key={way} className="btn btn--solid" text={way === 'ai' ? promptText(made) : way === 'react' ? reactCode(made) : htmlCode(made)}
                what={way === 'ai' ? 'prompt' : way === 'react' ? 'React code' : 'HTML code'} label="Copy" />
            </div>
            <div className="panel guide__panel" data-glass="">
              {way === 'ai' && <>
                <p className="guide__say">Paste this into Claude, Cursor or Lovable.</p>
                <pre className="code code--prose" tabIndex={0} aria-label="Prompt">{promptText(made)}</pre>
              </>}
              {way === 'react' && <>
                <div className="code code--line"><code>{INSTALL}</code><CopyButton text={INSTALL} what="install command" /></div>
                <pre className="code" tabIndex={0} aria-label="React code"><code>{highlight(reactCode(made))}</code></pre>
              </>}
              {way === 'web' && <>
                <p className="guide__say">Paste this where the marble should live.</p>
                <pre className="code" tabIndex={0} aria-label="HTML code"><code>{highlight(htmlCode(made))}</code></pre>
              </>}
            </div>
          </div>
          <footer className="foot">
            <span>Free, MIT © Justin Liao</span>
            <span className="foot__follow">
              <a href={`${base}docs/`}><BookIcon />Docs</a>
              <a href={GITHUB}><GitHubIcon />GitHub</a>
              <a href="https://x.com/imjustinliao" aria-label="X, @imjustinliao"><XIcon /></a>
            </span>
          </footer>
        </Shot>

        <Shot now={shot} id="palantir" label="Palantir, a special edition" back={<p className="palantir__word" aria-hidden="true"><span>Palantir</span></p>}>
          <div className="palantir">
            <h2><span className="sr-only">Palantir: </span>The special edition. A <span className="whole">seeing-stone</span> with a fire at its heart.</h2>
            <Dock label="The Palantir" here={shot === 'palantir'} groups={[
              { id: 'state', label: 'State', now: nameOf(eye), panel: <Options options={STATE_PICKS} value={eye} onPick={setEye} line={PALANTIR_LINES[eye]} /> },
              { id: 'feeling', label: 'Feeling', now: nameOf(eyeFeeling), panel: <Options options={EMOTION_PICKS} value={eyeFeeling} onPick={setEyeFeeling} line={lineOf(eyeFeeling)} /> },
            ]}>
              <a className="btn" data-glass="" href={`${base}palantir/`} aria-label="Look closer at the Palantir"><EyeIcon />Look</a>
            </Dock>
          </div>
        </Shot>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Home /></StrictMode>);
