import type { CSSProperties } from 'react';
import { travel } from '../world/stage';
import type { SceneId } from '../world/views';

const STOPS: { id: SceneId; label: string }[] = [
  { id: 'top', label: 'Start' }, { id: 'talk', label: 'States' }, { id: 'styles', label: 'Styles' },
  { id: 'create', label: 'Create' }, { id: 'guide', label: 'Guide' }, { id: 'palantir', label: 'Palantir' },
];

/** The way through the page: a glass tube with a marble in it, in your marble's colours. It rolls to where you are. */
export function Run({ shot }: { shot: SceneId }) {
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
