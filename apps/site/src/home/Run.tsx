import type { CSSProperties } from 'react';
import { travel, type ShotId } from '../world/engine';

export const STOPS: { id: ShotId; label: string }[] = [
  { id: 'top', label: 'Start' }, { id: 'listening', label: 'Listening' }, { id: 'thinking', label: 'Thinking' }, { id: 'searching', label: 'Searching' },
  { id: 'speaking', label: 'Speaking' }, { id: 'styles', label: 'Styles' }, { id: 'create', label: 'Create' }, { id: 'palantir', label: 'Palantir' }, { id: 'guide', label: 'Guide' },
];

/** The way through the page: a glass tube with a marble in it, in your marble's colours. It rolls to where you are. */
export function Run({ shot }: { shot: ShotId }) {
  const at = STOPS.findIndex(s => s.id === shot);
  return (
    <nav className="run" data-glass="" aria-label="Page" style={{ '--at': at } as CSSProperties}>
      <span className="run__ball" aria-hidden="true"><span /></span>
      {STOPS.map(s => (
        <a key={s.id} href={`#${s.id}`} aria-current={s.id === shot ? 'location' : undefined}
          onClick={e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); travel(s.id); }}><span>{s.label}</span></a>
      ))}
    </nav>
  );
}
