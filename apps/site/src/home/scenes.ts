// What the home page is made of, and what the visitor has chosen so far.
import type { PaletteName } from 'talking-marble';
import { createStore } from '../kit/store';
import { BUILT_INS, colorsOf, type Colors } from '../palettes';

export const SCENES = [
  { id: 'home', name: 'Home' }, { id: 'choose', name: 'Choose' }, { id: 'customize', name: 'Customize' },
  { id: 'create', name: 'Create' }, { id: 'guide', name: 'Guide' }, { id: 'palantir', name: 'Palantir' },
] as const;
export const HOME = 0, CHOOSE = 1, CUSTOMIZE = 2, CREATE = 3, GUIDE = 4, PALANTIR = 5;
export type Seen = 'marble' | 'chat' | 'call';
/** A blank marble: white clay, waiting for colour. */
export const CLAY: Colors = ['#f4f1ec', '#d9d6d2', '#a9a8ab', '#efe6da'];

export const ui = createStore({
  scene: HOME as number, moving: false,
  lead: 'pearl' as PaletteName, over: null as PaletteName | null,
  state: 'speaking', emotion: null as string | null, seen: 'marble' as Seen, halo: true,
  hero: 'listening', night: 'searching', nightFeeling: null as string | null,
  /** The visitor's own: its colours, its motion, and whether its colour is being mixed right now. */
  mine: CLAY as Colors, look: {} as Record<string, number>, mixing: false,
  /** Marbles holding their picture while a much larger one is drawn beside them (stage.ts). */
  hold: '',
});
export const indexOf = (p: PaletteName) => BUILT_INS.indexOf(p);
/** Whether anything has been made on Create. */
export const made = (s: { mine: Colors; look: Record<string, number> }) => s.mine.join() !== CLAY.join() || Object.keys(s.look).length > 0;
export { BUILT_INS, colorsOf };
