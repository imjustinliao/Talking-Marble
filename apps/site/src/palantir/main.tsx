// The special edition's own page: the seeing-stone, what it shows, and the code to have one.
import { StrictMode, memo, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PalantirMarble } from 'talking-marble/palantir';
import '../kit/kit.css';
import './palantir.css';
import { FEELINGS, Field, STATE_CHOICES } from '../kit/choices';
import { Backdrop } from '../kit/Backdrop';
import { Code } from '../kit/Code';
import { BookIcon } from '../kit/icons';
import { Button, Copy, Switch } from '../kit/kit';
import { DOCS, Foot, Top } from '../kit/Page';
import { PALANTIR_LINES } from '../presets';
import { useSimulatedLevel } from '../simulated';
import { NIGHT } from '../stone/worlds';

/** The story it tells by itself until you choose: a voice agent's turn, from sleep to speech. */
const TOUR = ['idle', 'connecting', 'listening', 'thinking', 'searching', 'speaking'], BEAT_MS = 5200;
const CODE = {
  react: `import { PalantirMarble } from 'talking-marble/palantir';

<PalantirMarble
  state={agentState}
  audio={agentStream}
  size={320}
/>`,
  html: `<script type="module">
  import 'talking-marble/palantir/element';
</script>

<palantir-marble state="listening" size="320">
</palantir-marble>`,
} as const;
type Way = keyof typeof CODE;
const WAYS: { value: Way; label: string }[] = [{ value: 'react', label: 'React' }, { value: 'html', label: 'HTML' }];

/** The stone, with a simulated voice where it hears one. On its own, so the voice re-renders nothing else. */
const Stone = memo(function Stone({ state, emotion }: { state: string; emotion: string | null }) {
  const level = useSimulatedLevel(state === 'listening' || state === 'speaking');
  return <PalantirMarble state={state} emotion={emotion ?? undefined} level={level} watch label="Palantir" />;
});

function Page() {
  const [state, setState] = useState('idle'), [emotion, setEmotion] = useState<string | null>(null), [touring, setTouring] = useState(true), [way, setWay] = useState<Way>('react');
  useEffect(() => {
    if (!touring) return;
    const t = setInterval(() => { if (!document.hidden) setState(s => TOUR[(TOUR.indexOf(s) + 1) % TOUR.length]!); }, BEAT_MS);
    return () => clearInterval(t);
  }, [touring]);
  return <>
    <Backdrop world={NIGHT} lamp=".globe" />
    <Top />
    <main id="main" tabIndex={-1}>
      <section className="see" aria-labelledby="title">
        <div className="see__side" data-read>
          <p className="see__kind">Special edition</p>
          <h1 id="title" className="title">Palantir<span className="sr"> Marble</span></h1>
          <p className="lead" aria-live="polite">{PALANTIR_LINES[state]}</p>
          <Field name="State"><Switch label="State" wheel options={STATE_CHOICES} value={state} onPick={s => { setTouring(false); setState(s); }} /></Field>
          <Field name="Emotion"><Switch label="Emotion" wheel options={FEELINGS} value={emotion} onPick={setEmotion} /></Field>
        </div>
        <div className="globe" data-testid="palantir"><Stone state={state} emotion={emotion} /></div>
      </section>
      <section className="use" aria-labelledby="use">
        <div className="use__say" data-read>
          <h2 id="use" className="title">Swap one tag</h2>
          <p className="lead">The same states, feelings and settings as Talking Marble.</p>
          <div className="row"><Copy text="npm i talking-marble" what="install command" lit>Install</Copy><Button href={DOCS} icon={<BookIcon />}>Docs</Button></div>
        </div>
        <div className="use__code"><Switch label="Code for" options={WAYS} value={way} onPick={setWay} /><Code title={way === 'react' ? 'React' : 'Any framework, or none'} code={CODE[way]} /></div>
      </section>
      <p className="fine" data-read>
        A fan-made tribute to the seeing-stones of Middle-earth, drawn from scratch in code. Not affiliated with or
        endorsed by the Tolkien Estate, Middle-earth Enterprises, Warner Bros. or Palantir Technologies.
      </p>
    </main>
    <div className="end"><Foot /></div>
  </>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>);
