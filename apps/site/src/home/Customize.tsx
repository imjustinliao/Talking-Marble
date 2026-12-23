// Customize: what a marble can show, each choice in its own labelled switch, beside the marble doing it.
import { useState } from 'react';
import { FEELINGS, Field, STATE_CHOICES } from '../kit/choices';
import { BackIcon, HangIcon, MicIcon, MicOffIcon, NextIcon, SendIcon } from '../kit/icons';
import { Button, Switch, Toggle } from '../kit/kit';
import { paletteLabel } from '../palettes';
import { BUILT_INS, indexOf, ui, type Seen } from './scenes';
import type { Stage } from './stage';

const SEEN: { value: Seen; label: string }[] = [{ value: 'marble', label: 'Marble' }, { value: 'chat', label: 'Chat' }, { value: 'call', label: 'Call' }];

const SAID: Record<string, string> = { idle: 'Ready', connecting: 'Connecting…', listening: 'Listening…', thinking: 'Thinking…', searching: 'Searching…', speaking: 'Speaking…', error: 'Something went wrong' };
/** The marble at work: at the head of a chat, and on a call. */
function Demos() {
  const { state } = ui.use(), [mute, setMute] = useState(false);
  return <>
    <div className="demo demo--chat" data-in="1" data-seen="chat" aria-hidden="true"><div className="demo__card" data-glass="panel">
      <div className="demo__head"><i data-slot="chat" /><p>Marble<small>{SAID[state]}</small></p></div>
      <p className="bubble bubble--me">Find me a quiet café nearby.</p>
      <p className="bubble">There’s one two streets away, open until nine. Shall I save you a table?</p>
      <p className="bubble bubble--me">Yes, by the window.</p>
      <div className="demo__type"><span>Message</span><SendIcon /></div>
    </div></div>
    <div className="demo demo--call" data-in="1" data-seen="call"><div className="demo__card" data-glass="panel">
      <i data-slot="call" /><p>Marble<small>{mute ? 'You are muted' : SAID[state]}</small></p>
      <div className="row"><Button round label={mute ? 'Unmute' : 'Mute'} icon={mute ? <MicOffIcon /> : <MicIcon />} onClick={() => setMute(!mute)} /><Button round lit label="Hang up" icon={<HangIcon />} onClick={() => ui.set({ seen: 'marble' })} /></div>
    </div></div>
  </>;
}

export function Customize({ stage }: { stage: Stage | null }) {
  const s = ui.use(), i = indexOf(s.lead), step = (d: number) => stage?.lead(BUILT_INS[(i + d + BUILT_INS.length) % BUILT_INS.length]!);
  return <>
    <div className="side" data-read>
      <h2 className="title" data-in="0" data-glass="type">{paletteLabel(s.lead)}</h2>
      <Field name="State" n={1}><Switch label="State" wheel options={STATE_CHOICES} value={s.state} onPick={state => ui.set({ state })} /></Field>
      <Field name="Emotion" n={2}><Switch label="Emotion" wheel options={FEELINGS} value={s.emotion} onPick={emotion => ui.set({ emotion })} /></Field>
      <div className="pair">
        <Field name="Seen in" n={3}><Switch label="Seen in" options={SEEN} value={s.seen} onPick={seen => ui.set({ seen })} /></Field>
        <Field name="Halo" n={3}><Toggle label="Halo" on={s.halo} onChange={halo => ui.set({ halo })} /></Field>
      </div>
    </div>
    <div className="show" data-view={s.seen}>
      <i className="show__marble" data-slot="marble" /><Demos />
      <div className="turn" data-in="4" data-read><Button round label="Previous marble" icon={<BackIcon />} onClick={() => step(-1)} /><span aria-live="polite">{i + 1} / {BUILT_INS.length}</span><Button round label="Next marble" icon={<NextIcon />} onClick={() => step(1)} /></div>
    </div>
  </>;
}
