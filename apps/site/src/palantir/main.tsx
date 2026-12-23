import { StrictMode, memo, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PalantirMarble } from 'talking-marble/palantir';
import { CopyButton } from '../components/CopyButton';
import { deviceTier } from '../perf';
import { EMOTION_PICKS, STATE_PICKS } from '../presets';
import { useSimulatedLevel } from '../simulated';
import { CodeBlock } from '../ui/CodeBlock';
import { Bar, Foot, GITHUB, Slab } from '../ui/Frame';
import { BookIcon, GitHubIcon } from '../ui/icons';
import '../styles/base.css';
import '../styles/palantir.css';

deviceTier();

/** What the stone does in each state, in a line. */
const LINES: Record<string, string> = {
  idle: 'Black crystal, asleep. Pale veins drift inside.',
  connecting: 'A haze gathers and an ember wakes in its heart.',
  listening: 'Fire winds inward through the smoke, drawn to your voice.',
  thinking: 'The whole globe storms, and its light slips through the glass.',
  searching: 'The Eye opens and looks about. Move your pointer: it sees you.',
  speaking: 'The Eye is on you. The voice drives its flames.',
  error: 'The slit snaps thin. Lightning, and a shudder.',
};
/** The story it tells by itself until you choose: a voice agent's turn, from sleep to speech. */
const TOUR = ['idle', 'connecting', 'listening', 'thinking', 'searching', 'speaking'];
const BEAT_MS = 5200;
const CODE = {
  React: `import { PalantirMarble } from 'talking-marble/palantir';

<PalantirMarble
  state={agentState}
  audio={agentStream}
  size={320}
/>`,
  HTML: `<script type="module">
  import 'talking-marble/palantir/element';
</script>

<palantir-marble state="listening" size="320">
</palantir-marble>`,
} as const;
type Lang = keyof typeof CODE;

/** The stone, with a simulated voice where it hears one. On its own, so the voice re-renders nothing else. */
const Stone = memo(function Stone({ state, emotion }: { state: string; emotion: string | null }) {
  const level = useSimulatedLevel(state === 'listening' || state === 'speaking');
  return <PalantirMarble state={state} emotion={emotion ?? undefined} level={level} watch label="Palantir" />;
});

/** A row of choices; the chosen one is lit. */
function Choices<T extends string | null>({ label, options, value, onPick }: { label: string; options: readonly T[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="choices">
      <p className="choices__label" id={`choice-${label}`}>{label}</p>
      <div className="choices__row" role="group" aria-labelledby={`choice-${label}`}>
        {options.map(o => <button key={String(o)} type="button" className="chip" aria-pressed={o === value} onClick={() => onPick(o)}>{o ?? 'none'}</button>)}
      </div>
    </div>
  );
}

function Page() {
  const [state, setState] = useState('idle');
  const [emotion, setEmotion] = useState<string | null>(null);
  const [touring, setTouring] = useState(true);
  const [lang, setLang] = useState<Lang>('React');
  useEffect(() => {
    if (!touring) return;
    const t = setInterval(() => { if (!document.hidden) setState(s => TOUR[(TOUR.indexOf(s) + 1) % TOUR.length]!); }, BEAT_MS);
    return () => clearInterval(t);
  }, [touring]);
  return (
    <div className="palantir" data-state={state}>
      <Slab night />
      <Bar page="palantir" />
      <main id="main" tabIndex={-1}>
        <section className="palantir__stage" aria-labelledby="palantir-title">
          <div className="palantir__stone" data-testid="palantir">
            <Stone state={state} emotion={emotion} />
          </div>
          <div className="palantir__words">
            <p className="palantir__kind">Special edition</p>
            <h1 id="palantir-title" className="palantir__title">Palantir Marble</h1>
            <p className="palantir__does" aria-live="polite">{LINES[state]}</p>
            <Choices label="State" options={STATE_PICKS} value={state} onPick={s => { setTouring(false); setState(s); }} />
            <Choices label="Emotion" options={EMOTION_PICKS} value={emotion} onPick={setEmotion} />
          </div>
        </section>
        <section className="palantir__use" aria-labelledby="use-title">
          <div className="palantir__say">
            <h2 id="use-title">Give it your agent’s voice.</h2>
            <p>The same states, feelings and settings as Talking Marble. Swap one tag.</p>
            <div className="palantir__cmd"><code className="mono">npm i talking-marble</code><CopyButton text="npm i talking-marble" what="install command" /></div>
            <div className="row">
              <a className="btn" href={`${import.meta.env.BASE_URL}docs/`}><BookIcon />Docs</a>
              <a className="btn" href={GITHUB}><GitHubIcon />GitHub</a>
            </div>
          </div>
          <div className="palantir__code">
            <div className="choices__row" role="group" aria-label="Code for">
              {(['React', 'HTML'] as const).map(l => <button key={l} type="button" className="chip" aria-pressed={l === lang} onClick={() => setLang(l)}>{l}</button>)}
            </div>
            <CodeBlock label={lang === 'React' ? 'React' : 'Any framework, or none'} code={CODE[lang]} what={`${lang} code`} />
          </div>
          <p className="fine palantir__fine">
            A fan-made tribute to the seeing-stones of Middle-earth, drawn from scratch in code. Not affiliated with or
            endorsed by the Tolkien Estate, Middle-earth Enterprises, Warner Bros. or Palantir Technologies.
          </p>
        </section>
      </main>
      <Foot />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>);
