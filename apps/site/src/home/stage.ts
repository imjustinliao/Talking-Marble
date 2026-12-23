// The home page's five scenes: which place each is in, and where the marble stands.
import type { PaletteName } from 'talking-marble';
import { colorsOf, type Colors } from '../palettes';
import { createFilm, slotIn } from '../parts/film';
import type { PlaceName } from '../parts/places';
import { createStore } from '../parts/store';

export const HOME = 0, MARBLES = 1, CREATE = 2, GET = 3, PALANTIR = 4;
const SLOTS = ['home', 'marbles', 'create', 'get'];
/** Where the statue's lips end, in its photograph. */
const LIPS = [0.3285, 0.3315] as const;
export const ui = createStore({
  scene: HOME as number, lead: 'pearl' as PaletteName, hero: 'speaking', state: 'speaking', emotion: 'none', night: 'searching', nightEmotion: 'none', /** Each dial goes round by itself until it is touched. */ tour: true, nightTour: true,
  mine: colorsOf('pearl') as Colors, look: {} as Record<string, number>, /** The colours are being dragged, so they follow at once. */ mixing: false,
});

export function createStage(root: HTMLElement, canvas: HTMLCanvasElement) {
  const place = (n: number): PlaceName => (n === MARBLES ? ui.get().lead : (['home', 'pearl', 'water', 'columns', 'palantir'] as const)[n]!);
  const worn = (n: number) => getComputedStyle(document.documentElement).getPropertyValue(`--p${n}`).trim() || '#ffffff';
  const film = createFilm(root, canvas, {
    hash: ['', 'marbles', 'create', 'install', 'palantir'], place, soon: ['pearl', 'water', 'columns'],
    marbles: {
      one: n => { if (n !== PALANTIR) return slotIn(root, SLOTS[n]!); const s = slotIn(root, 'palantir'); return { ...s, size: s.size * 0.4, alpha: 0 }; },
      palantir: n => { const s = slotIn(root, 'palantir'); return n === PALANTIR ? s : { ...s, y: s.y + innerHeight * 0.4, size: s.size * 0.7, alpha: 0 }; },
    },
    lamp: n => (n === PALANTIR ? { id: 'palantir', colors: ['#ff5a1e', '#ff2a08'] } : { id: 'one', colors: [worn(1), worn(2)] }),
    state: n => { const s = ui.get(); return n === HOME ? s.hero : n === MARBLES ? s.state : n === PALANTIR ? s.night : 'speaking'; },
    enter(n, before) {
      const s = ui.get(); // what you make starts from the marble you were looking at
      ui.set(n === CREATE && before < CREATE && !s.mixing && Object.keys(s.look).length === 0 ? { scene: n, mine: colorsOf(s.lead) } : { scene: n });
    },
  });
  return { ...film, lips: () => film.point('home', ...LIPS), lead(id: PaletteName) { film.toward(id, ui.get().lead); ui.set({ lead: id }); } };
}
export type Stage = ReturnType<typeof createStage>;
