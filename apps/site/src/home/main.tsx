import { StrictMode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { resolveState, type OrbPreset } from 'talking-marble';
import { CopyButton } from '../components/CopyButton';
import { highlight } from '../components/Highlight';
import { BUILT_INS, colorsOf, paletteLabel, type Colors } from '../palettes';
import { ColorPicker } from '../ui/ColorPicker';
import { BookIcon, EyeIcon, GitHubIcon, PauseIcon, PlayIcon, ResetIcon, XIcon } from '../ui/icons';
import { World, type Role } from '../world/World';
import { travel, type Cast, type Scene, type ShotId } from '../world/engine';
import { INSTALL, htmlCode, promptText, reactCode, type Made } from './code';
import '../styles/base.css';
import '../styles/home.css';

const base = import.meta.env.BASE_URL;
const GITHUB = 'https://github.com/imjustinliao/Talking-Marble';
const NAMES = BUILT_INS.map(paletteLabel);

const NAV: { id: ShotId; label: string }[] = [
  { id: 'speak', label: 'Speak' }, { id: 'styles', label: 'Styles' }, { id: 'create', label: 'Create' }, { id: 'palantir', label: 'Palantir' }, { id: 'guide', label: 'Guide' },
];
const DOING = [
  { state: 'listening', word: 'Listening', line: 'You talk, and it leans in. Long, slow swells follow your voice.' },
  { state: 'thinking', word: 'Thinking', line: 'The colours wind up and fold faster while it works something out.' },
  { state: 'searching', word: 'Searching', line: 'It looks outward, ring after ring, until it finds the answer.' },
  { state: 'speaking', word: 'Speaking', line: 'Its voice leaves the marble and runs through the stone.' },
];
const FEELINGS = ['happy', 'calm', 'excited', 'curious', 'sad'];
/** The four dials: plain names for the parameters that change a marble the most. */
const DIALS = [
  { key: 'speed', label: 'Flow', min: 0.2, max: 3 }, { key: 'turbulence', label: 'Folds', min: 0, max: 1 },
  { key: 'veins', label: 'Ribbons', min: 0, max: 1 }, { key: 'glow', label: 'Glow', min: 0, max: 1 },
];
const REST = resolveState('idle') as unknown as Record<string, number>;
const COLOURS = ['Body', 'First', 'Second', 'Third'];
const EYE = [{ id: 'listening', label: 'Listening' }, { id: 'thinking', label: 'Thinking' }, { id: 'speaking', label: 'Speaking' }];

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
function Shot({ id, back, children, label }: { id: ShotId; back?: ReactNode; children: ReactNode; label: string }) {
  return (
    <section id={id} className={`shot shot--${id}`} aria-label={label}>
      {back && <div className="pane pane--back">{back}</div>}
      <div className="pane pane--front">{children}</div>
    </section>
  );
}

/** To a part of the page; Speak opens on its first word. */
const visit = (id: string) => travel(id, id === 'top' ? 0 : id === 'speak' ? 0.125 : 0.5);

function Home() {
  const [scene, setScene] = useState<Scene>({ shot: 'top', step: 0, six: false, home: true, palantir: false, dark: false, live: true });
  const [chosen, setChosen] = useState(0);
  const [custom, setCustom] = useState<Colors | null>(null);
  const [look, setLook] = useState<Record<string, number>>({});
  const [feeling, setFeeling] = useState<string | null>(null);
  const [voice, setVoice] = useState(true);
  const [eye, setEye] = useState('speaking');
  const [paused, setPaused] = useState(false);
  const [way, setWay] = useState<'ai' | 'react' | 'web'>('ai');
  const { shot, step } = scene;

  const colors = useMemo(() => BUILT_INS.map((id, i) => (custom && i === chosen ? custom : colorsOf(id))), [custom, chosen]);
  const mine = colors[chosen]!;
  // What the marble is doing: the page's story, until the visitor changes it.
  const hero = useMemo<Role>(() => {
    const state = shot === 'speak' ? DOING[step]!.state : shot === 'styles' || shot === 'palantir' ? 'idle' : voice ? 'speaking' : 'idle';
    const own = shot === 'create' || shot === 'guide';
    const presets: Record<string, OrbPreset> | undefined = Object.keys(look).length ? { [state]: look } : undefined;
    return { state, emotion: own ? feeling : null, presets, talks: state === 'speaking' || state === 'listening' };
  }, [shot, step, voice, look, feeling]);
  const cast = useMemo<Cast>(() => ({
    chosen, colors, paused, palantirInks: ['#9c1203', '#ff5c08', '#ffd27a'],
    talking: hero.state === 'speaking' ? 1 : hero.state === 'listening' ? 0.45 : 0,
    palantirTalking: eye === 'speaking' ? 1 : eye === 'listening' ? 0.5 : 0.22,
  }), [chosen, colors, paused, hero.state, eye]);
  const made: Made = { palette: BUILT_INS[chosen]!, colors: custom, look, feeling };

  // The page renders after load, so the browser's own jump to a link's #part missed it: make it now.
  useLayoutEffect(() => { const id = location.hash.slice(1); if (id) visit(id); }, []);
  useEffect(() => { document.documentElement.dataset.shot = shot; }, [shot]);
  useEffect(() => { document.documentElement.classList.toggle('night', scene.dark); }, [scene.dark]); // the ink turns when the light does
  const pick = useCallback((i: number) => { setChosen(i); setCustom(null); }, []);
  const talk = useCallback(() => setVoice(v => !v), []);
  // A link to a part of the page takes the camera there.
  const go = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const id = e.currentTarget.hash.slice(1);
    if (!id || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    visit(id);
    history.replaceState(null, '', id === 'top' ? location.pathname : `#${id}`);
  };
  const tint = { '--m0': mine[0], '--m1': mine[1], '--m2': mine[2], '--m3': mine[3] } as CSSProperties;

  return (
    <div className="page" style={tint}>
      <a className="skip" href="#main">Skip to content</a>
      <World scene={scene} cast={cast} hero={hero} palantirState={eye} names={NAMES} onScene={setScene} onPick={pick} onHero={talk} />

      <header className="nav" data-glass="">
        <a className="nav__name" href="#top" onClick={go}>Talking Marble</a>
        <nav aria-label="Page">
          {NAV.map(n => <a key={n.id} href={`#${n.id}`} onClick={go} aria-current={shot === n.id ? 'location' : undefined}>{n.label}</a>)}
        </nav>
      </header>
      <button type="button" className="still" data-glass="" onClick={() => setPaused(p => !p)} aria-label={paused ? 'Play the motion' : 'Pause the motion'}>{paused ? <PlayIcon /> : <PauseIcon />}</button>

      <main id="main" tabIndex={-1}>
        <Shot id="top" label="Talking Marble" back={<h1 className="title"><span>Talking</span> <span>Marble</span></h1>}>
          <div className="intro">
            <p className="lede">A living marble for anything you build that talks.</p>
            <div className="row">
              <a className="btn btn--solid" href="#guide" onClick={go}>Get it</a>
              <a className="btn" data-glass="" href="#styles" onClick={go}>Styles</a>
            </div>
          </div>
        </Shot>

        <Shot id="speak" label="It shows what your agent is doing" back={
          <div className="words" aria-hidden="true">{DOING.map((d, i) => <span key={d.state} data-on={i === step || undefined}>{d.word}</span>)}</div>
        }>
          <div className="speak">
            <h2 className="speak__title">You always know what it’s doing.</h2>
            <p aria-live="polite"><span className="sr-only">{DOING[step]!.word}. {DOING[step]!.line}</span></p>
            <div className="speak__lines" aria-hidden="true">{DOING.map((d, i) => <p key={d.state} data-on={i === step || undefined}>{d.line}</p>)}</div>
            <Pick label="What the marble is doing" options={DOING.map(d => ({ id: d.state, label: d.word }))} value={DOING[step]!.state}
              onPick={s => travel('speak', (DOING.findIndex(d => d.state === s) + 0.5) / DOING.length)} />
          </div>
        </Shot>

        <Shot id="styles" label="Styles">
          <div className="styles">
            <h2>Six, straight from the ground.</h2>
            <p>Touch one to choose it. Its colours fill the stone, and it follows you down the page.</p>
          </div>
          <p className="styles__name" aria-live="polite">{custom ? 'Yours' : NAMES[chosen]}</p>
        </Shot>

        <Shot id="create" label="Create your own">
          <div className="create">
            <h2>Then make it yours.</h2>
            <div className="panel" data-glass="">
              <div className="create__colours">
                {COLOURS.map((l, i) => <ColorPicker key={l} label={l} value={mine[i]!} onChange={hex => { const next = [...mine] as Colors; next[i] = hex; setCustom(next); }} />)}
              </div>
              <div className="create__dials">
                {DIALS.map(d => {
                  const v = look[d.key] ?? REST[d.key]!;
                  return (
                    <label key={d.key} className="dial"><span>{d.label}</span>
                      <input type="range" min={d.min} max={d.max} step={0.01} value={v} style={{ '--at': `${((v - d.min) / (d.max - d.min)) * 100}%` } as CSSProperties}
                        onChange={e => setLook(l => ({ ...l, [d.key]: +e.target.value }))} />
                    </label>
                  );
                })}
              </div>
              <div className="create__feel" role="group" aria-label="A feeling">
                {FEELINGS.map(f => <button key={f} type="button" className="chip" aria-pressed={feeling === f} onClick={() => setFeeling(feeling === f ? null : f)}>{f[0]!.toUpperCase() + f.slice(1)}</button>)}
              </div>
              <div className="row">
                <a className="btn btn--solid" href="#guide" onClick={go}>Use it</a>
                <button type="button" className="btn btn--round" aria-label="Start over" title="Start over" disabled={!custom && !feeling && !Object.keys(look).length} onClick={() => { setCustom(null); setLook({}); setFeeling(null); }}><ResetIcon /></button>
              </div>
            </div>
          </div>
        </Shot>

        <Shot id="palantir" label="Palantir, a special edition" back={<p className="palantir__word" aria-hidden="true"><span>Palantir</span></p>}>
          <div className="palantir">
            <h2><span className="sr-only">Palantir: </span>A seeing-stone, with a fire at its heart.</h2>
            <p>The special edition. Black crystal, real flame, and an Eye that turns to follow you.</p>
            <Pick label="What the Palantir is doing" options={EYE} value={eye} onPick={setEye} />
            <a className="btn" data-glass="" href={`${base}palantir/`} aria-label="Look closer at the Palantir"><EyeIcon />Look</a>
          </div>
        </Shot>

        <Shot id="guide" label="Guide">
          <div className="guide">
            <h2>Put it in what you’re building.</h2>
            <Pick label="How you build" options={[{ id: 'ai', label: 'AI' }, { id: 'react', label: 'React' }, { id: 'web', label: 'HTML' }]} value={way} onPick={setWay} />
            <div className="panel guide__panel" data-glass="">
              {way === 'ai' && <>
                <p className="guide__say">Copy this and paste it into Claude, Cursor, Lovable or whatever you build with. Your marble is already in it.</p>
                <pre className="code code--prose" tabIndex={0} aria-label="Prompt">{promptText(made)}</pre>
                <CopyButton className="btn btn--solid" text={promptText(made)} what="prompt" label="Copy" />
              </>}
              {way === 'react' && <>
                <div className="code code--line"><code>{INSTALL}</code><CopyButton text={INSTALL} what="install command" /></div>
                <pre className="code" tabIndex={0} aria-label="React code"><code>{highlight(reactCode(made))}</code></pre>
                <CopyButton className="btn btn--solid" text={reactCode(made)} what="React code" label="Copy" />
              </>}
              {way === 'web' && <>
                <p className="guide__say">Plain HTML, Vue, Svelte, Framer, Webflow: paste this where the marble should live.</p>
                <pre className="code" tabIndex={0} aria-label="HTML code"><code>{highlight(htmlCode(made))}</code></pre>
                <CopyButton className="btn btn--solid" text={htmlCode(made)} what="HTML code" label="Copy" />
              </>}
            </div>
            <div className="row">
              <a className="btn" data-glass="" href={`${base}docs/`}><BookIcon />Docs</a>
              <a className="btn" data-glass="" href={GITHUB}><GitHubIcon />GitHub</a>
            </div>
          </div>
          <footer className="foot">
            <span>Free and open source, MIT © Justin Liao</span>
            <span className="foot__follow">
              <a href="https://x.com/imjustinliao" aria-label="X, @imjustinliao"><XIcon /></a>
              <a href="https://github.com/imjustinliao" aria-label="GitHub, @imjustinliao"><GitHubIcon /></a>
            </span>
          </footer>
        </Shot>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Home /></StrictMode>);
