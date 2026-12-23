// The flute as a list: three ways to take the marble home, each one press.
import type { ReactNode } from 'react';
import { useCopy } from './parts';

export function Rows({ rows }: { rows: readonly (readonly [name: string, say: ReactNode, text: string])[] }) {
  const { done, copy } = useCopy();
  return <div className="flute rows" data-flute data-in="1">{rows.map(([name, say, text]) =>
    <button key={name} type="button" onClick={() => copy(name, text)}><em>{name}</em><small>{say}</small><b aria-live="polite">{done === name ? 'Copied' : 'Copy'}</b></button>)}</div>;
}
