// What a marble can be told to show, as the switches offer it.
import type { ReactNode } from 'react';
import { EMOTION_PICKS, STATE_PICKS } from '../presets';

const word = (s: string) => s[0]!.toUpperCase() + s.slice(1);
export const STATE_CHOICES = STATE_PICKS.map(s => ({ value: s, label: word(s) }));
export const FEELINGS = EMOTION_PICKS.map(e => ({ value: e, label: e ? word(e) : 'None' }));

/** A control and its name. `n`: its turn to come in, on a page with scenes. */
export function Field({ name, children, n }: { name: string; children: ReactNode; n?: number }) {
  return <div className="field" data-in={n}><p className="field__name" aria-hidden="true">{name}</p>{children}</div>;
}
