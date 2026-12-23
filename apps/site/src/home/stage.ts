// The home page's five scenes: which place each is in, and where the marble stands.
import type { PaletteName } from 'talking-marble';
import { colorsOf, type Colors } from '../palettes';
import { createFilm, slotIn, type Spot } from '../parts/film';
import type { PlaceName } from '../parts/places';
import { createStore } from '../parts/store';
import { PALANTIR_OUT } from '../release';

export const HOME = 0, MARBLES = 1, CREATE = 2, GET = 3, PALANTIR = 4;
const SLOTS = ['home', 'marbles', 'create', 'get'];
/** Where the statue's lips end, in its photograph. */
const LIPS = [0.3285, 0.3315] as const;
export const ui = createStore({
  scene: HOME as number, lead: 'pearl' as PaletteName, hero: 'speaking', /** Where each clock starts: at something worth seeing. */ state: 'listening', emotion: 'none', night: 'searching', nightEmotion: 'none',
  mine: colorsOf('pearl') as Colors, look: {} as Record<string, number>, /** What it does while you make it, and how it feels. */ pose: 'speaking', mood: 'none', /** The colours are being dragged, so they follow at once. */ mixing: false,
});

export function createStage(root: HTMLElement, canvas: HTMLCanvasElement) {
  const place = (n: number): PlaceName => (n === MARBLES ? ui.get().lead : (['home', 'pearl', 'water', 'columns', 'palantir'] as const)[n]!);
  const worn = (n: number) => getComputedStyle(document.documentElement).getPropertyValue(`--p${n}`).trim() || '#ffffff';
  /** On a phone its place in Create changes with what you are changing: it goes there, it does not jump. */
  let last: Spot | null = null, when = 0;
  const settle = (to: Spot): Spot => { const t = performance.now(), k = 1 - Math.exp((when - t) / 130), from = last && t - when < 200 ? last : to; when = t; return (last = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, size: from.size + (to.size - from.size) * k, alpha: 1 }); };
  const film = createFilm(root, canvas, {
    hash: ['', 'marbles', 'create', 'install', ...(PALANTIR_OUT ? ['palantir'] : [])], place, soon: ['pearl', 'water', 'columns'],
    marbles: {
      one: n => { if (n === CREATE) return settle(slotIn(root, 'create')); if (n !== PALANTIR) return slotIn(root, SLOTS[n]!); const s = slotIn(root, 'palantir'); return { ...s, size: s.size * 0.4, alpha: 0 }; },
      ...(PALANTIR_OUT && { palantir: (n: number) => { const s = slotIn(root, 'palantir'); return n === PALANTIR ? s : { ...s, y: s.y + innerHeight * 0.4, size: s.size * 0.7, alpha: 0 }; } }),
    },
    lamp: n => (n === PALANTIR ? { id: 'palantir', colors: ['#ff5a1e', '#ff2a08'] } : { id: 'one', colors: [worn(1), worn(2)] }),
    state: n => { const s = ui.get(); return n === HOME ? s.hero : n === MARBLES ? s.state : n === PALANTIR ? s.night : n === CREATE ? s.pose : 'listening'; },
    enter(n, before) {
      const s = ui.get(); // what you make starts from the marble you were looking at
      ui.set(n === CREATE && before < CREATE && !s.mixing && Object.keys(s.look).length === 0 ? { scene: n, mine: colorsOf(s.lead) } : { scene: n });
    },
  });
  return { ...film, lips: () => film.point('home', ...LIPS), lead(id: PaletteName) { film.toward(id, ui.get().lead); ui.set({ lead: id }); } };
}
export type Stage = ReturnType<typeof createStage>;
