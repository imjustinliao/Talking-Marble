import { palettes, type PaletteName } from 'talking-marble';

export type Colors = [string, string, string, string];

/** The built-in palettes: the six on the home page. */
export const BUILT_INS = Object.keys(palettes) as PaletteName[];

// One array per palette, made once: the same colours are the same value, so marbles wearing them never redraw for nothing.
const COLORS = Object.fromEntries(BUILT_INS.map(id => [id, [...palettes[id]] as Colors])) as Record<PaletteName, Colors>;

/** A built-in palette's four colours (ground first). Shared: copy before changing. */
export const colorsOf = (id: PaletteName): Colors => COLORS[id];
export const paletteLabel = (id: PaletteName) => id[0]!.toUpperCase() + id.slice(1);
