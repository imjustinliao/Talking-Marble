// How to take a marble home, and the three places that say so: a panel with the line to copy (at the top of the home page),
// a list (the Install scenes), and the sheet either opens, with every step in full.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Way } from './code';
import { highlight } from './highlight';
import { Icon } from './Icon';
import { Frame, Slab, useCopy, Words } from './parts';
import { calm } from './tick';

type Id = Way['id'];
/** One set of ways, whichever is chosen, and whether the sheet is open and what it came out of. */
export function useWays(ways: readonly Way[]) {
  const [at, pick] = useState<Id>('react'), [from, setFrom] = useState<Element | null>(null);
  return { ways, at, pick, from, open(el: Element, id = at) { pick(id); setFrom(el); }, close: () => setFrom(null) };
}
type Use = ReturnType<typeof useWays>;
const Switch = ({ use }: { use: Use }) => <Words label="How to use it" options={use.ways.map(w => ({ value: w.id, label: w.name }))} value={use.at} onPick={use.pick} />;

/** The short of it, on glass: which way, and the one thing to copy. */
export function WayPanel({ use }: { use: Use }) {
  const { done, copy } = useCopy(), way = use.ways.find(w => w.id === use.at)!;
  return <div className="flute way" data-flute data-in="2"><Switch use={use} />
    <button type="button" className="way__line" onClick={() => copy(way.id, way.steps[0]![1])}><code>{way.line}</code><Icon name={done === way.id ? 'done' : 'copy'} /><b className="unseen" aria-live="polite">{done === way.id ? 'Copied' : 'Copy'}</b></button></div>;
}
/** The flute as a list. */
export function WayRows({ use }: { use: Use }) {
  return <div className="flute rows" data-flute data-in="1">{use.ways.map(w =>
    <button key={w.id} type="button" aria-haspopup="dialog" onClick={e => use.open(e.currentTarget, w.id)}><em>{w.name}</em><small>{w.id === 'react' ? <code>{w.line}</code> : w.hint}</small><i className="plus" aria-hidden="true" /></button>)}</div>;
}
/** The sheet: it opens like a row of columns, out of what was pressed, and closes the same way. */
export function WaySheet({ use }: { use: Use }) {
  const box = useRef<HTMLDialogElement>(null), body = useRef<HTMLDivElement>(null), tall = useRef(0), { done, copy } = useCopy(), way = use.ways.find(w => w.id === use.at)!;
  useEffect(() => {
    const d = box.current!; if (!use.from) { d.removeAttribute('data-open'); const t = setTimeout(() => d.close(), calm() ? 0 : 420); return () => clearTimeout(t); }
    const r = use.from.getBoundingClientRect(); d.style.setProperty('--dx', `${((r.x + r.width / 2 - innerWidth / 2) * 0.3).toFixed()}px`); d.style.setProperty('--dy', `${((r.y + r.height / 2 - innerHeight / 2) * 0.3).toFixed()}px`);
    if (!d.open) d.showModal(); (d.firstElementChild as HTMLElement).focus(); d.scrollTop = 0; void d.offsetWidth; d.setAttribute('data-open', '');
  }, [use.from]);
  // Another way is longer or shorter: the sheet grows to it.
  useLayoutEffect(() => { const el = body.current!, was = tall.current, h = el.offsetHeight; tall.current = h; if (was && h && was !== h && !calm()) el.animate([{ height: `${was}px` }, { height: `${h}px` }], { duration: 480, easing: 'cubic-bezier(.22, .8, .24, 1)' }); }, [use.at, use.from]);
  return <dialog ref={box} className="how" aria-label="How to use it" onCancel={e => { e.preventDefault(); use.close(); }} onClick={e => { if (e.target === e.currentTarget) use.close(); }}>
    <div className="how__sheet" data-ink="dark" tabIndex={-1}><header><Switch use={use} /><button type="button" className="sign how__x" aria-label="Close" onClick={use.close}><Icon name="close" /></button></header>
      <div ref={body} className="how__body"><div key={way.id}><h2>{way.title}</h2>
        {way.steps.map(([say, text], i) => <section key={say}><p>{way.steps.length > 1 && <b>{i + 1}</b>}{say}</p>{i === way.steps.length - 1 ? <Slab icon={done === say ? 'done' : 'copy'} onClick={() => copy(say, text)} label={`Copy: ${say}`}>{done === say ? 'Copied' : 'Copy'}</Slab> : <Frame icon={done === say ? 'done' : 'copy'} onClick={() => copy(say, text)} label={`Copy: ${say}`} />}
          <pre><code>{way.id === 'prompt' ? text : highlight(text)}</code></pre></section>)}
      </div></div>
    </div></dialog>;
}
