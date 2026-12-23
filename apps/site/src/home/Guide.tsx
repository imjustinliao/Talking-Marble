// Guide: the visitor's marble, ready to hand to an AI, or the code itself.
import { useState } from 'react';
import { BookIcon } from '../kit/icons';
import { Button, Copy, Switch } from '../kit/kit';
import { highlight } from '../kit/highlight';
import { colorsOf } from '../palettes';
import { DOCS } from '../kit/Page';
import { htmlCode, promptText, reactCode, type Made } from './code';
import { made, ui } from './scenes';

type Way = 'ai' | 'react' | 'html';
const WAYS: { value: Way; label: string }[] = [{ value: 'ai', label: 'AI prompt' }, { value: 'react', label: 'React' }, { value: 'html', label: 'HTML' }];

export function Guide() {
  const s = ui.use(), [way, setWay] = useState<Way>('ai');
  // Whatever was made on Create; before that, the marble chosen.
  const mine: Made = { palette: s.lead, colors: made(s) && s.mine.join() !== colorsOf(s.lead).join() ? s.mine : null, look: s.look, feeling: s.emotion };
  const text = way === 'ai' ? promptText(mine) : way === 'react' ? reactCode(mine) : htmlCode(mine);
  return <>
    <div className="side" data-read>
      <h2 className="title" data-in="0" data-glass="type">Guide</h2>
      <p className="lead" data-in="1">Give your AI the prompt, or take the code.</p>
      <div className="row" data-in="2"><Switch label="How to use it" options={WAYS} value={way} onPick={setWay} /></div>
      <div className="sheet" data-in="3" data-glass="panel"><pre tabIndex={0} role="region" aria-label={WAYS.find(w => w.value === way)!.label} data-way={way}><code>{way === 'ai' ? text : highlight(text)}</code></pre></div>
      <div className="row" data-in="4"><Copy text={text} what={way === 'ai' ? 'prompt' : 'code'} lit>Copy</Copy><Button href={DOCS} icon={<BookIcon />}>Docs</Button></div>
    </div>
    <div className="show"><i className="show__marble" data-slot="guide" /></div>
  </>;
}
