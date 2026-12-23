// A piece of code: on a line of its own, never in a box that scrolls. A long one shows how it begins, the rest on request.
import { useId, useState } from 'react';
import { highlight } from './highlight';
import { Icon } from './Icon';
import { useCopy } from './parts';

export function Code({ code, title, long }: { code: string; title: string; long?: boolean }) {
  const { done, copy } = useCopy(), [open, setOpen] = useState(!long), id = useId();
  return <figure className="code">
    <figcaption><span>{title}</span><button type="button" className="sign" aria-label={`Copy ${title}`} title="Copy" onClick={() => copy('c', code)}><Icon name={done ? 'done' : 'copy'} /></button></figcaption>
    <pre id={id} role="region" aria-label={title} data-open={open}><code>{highlight(code)}</code></pre>
    {long && <button type="button" className="code__more" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{open ? 'Less' : 'All of it'}</button>}
  </figure>;
}
