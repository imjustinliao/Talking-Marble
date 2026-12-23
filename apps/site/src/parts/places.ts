// Every scene is a place: a photograph, how it is framed on a wide and on an upright screen, what moves in it, and the
// ink that reads on it. Photographs from Unsplash (credits: docs/design.md › Photographs).
export interface Place {
  src: string;
  /** The point of the photograph kept in view (0–1), and how close: wide screen, then upright. */
  wide: [x: number, y: number, zoom: number]; tall: [x: number, y: number, zoom: number];
  ink: 'light' | 'dark';
  /** The ink at the foot of the screen, when it is not the same. */
  foot?: 'light' | 'dark';
  /** What drifts: direction (share of the photograph), how much, how fast; and between which heights (from none to all). */
  flow?: { to: [number, number]; much: number; fast: number; from: number; full: number };
  /** Darkened toward the top and the foot, so words always read: 0 to 1; and the height where the foot begins (0.42). */
  shade: [top: number, foot: number, all: number, from?: number];
  /** How much of the marble's light falls on it. */
  lit: number;
  /** Seen until the photograph has come. */
  tone: string;
}
const sea = (from: number, full: number): Place['flow'] => ({ to: [0.012, 0.004], much: 1, fast: 0.11, from, full });
export const PLACES = {
  home: { src: 'home', wide: [0.5, 0.42, 1], tall: [0.345, 0.3, 1.02], ink: 'light', shade: [0.42, 0.62, 0.04], lit: 1.5, tone: '#4d5659' },
  pearl: { src: 'pearl', wide: [0.5, 0.43, 1.02], tall: [0.6, 0, 1.08], ink: 'dark', foot: 'light', flow: sea(0.7, 0.8), shade: [0, 0.6, 0, 0.72], lit: 0.25, tone: '#b9b4b8' },
  ember: { src: 'ember', wide: [0.5, 0.55, 1], tall: [0.5, 0.5, 1], ink: 'light', flow: { to: [0.02, -0.004], much: 1, fast: 0.09, from: 0.5, full: 0.42 }, shade: [0.3, 0.25, 0.37], lit: 0.5, tone: '#a2523a' },
  lagoon: { src: 'lagoon', wide: [0.5, 0.62, 1], tall: [0.42, 0.7, 1.05], ink: 'light', flow: { to: [0.008, 0.012], much: 1, fast: 0.12, from: 0, full: 0.01 }, shade: [0.46, 0.3, 0.38], lit: 0.5, tone: '#1a6f7c' },
  ink: { src: 'ink', wide: [0.5, 0.62, 1], tall: [0.52, 0.6, 1.02], ink: 'light', flow: { to: [0.016, 0], much: 1, fast: 0.06, from: 0.72, full: 0.8 }, shade: [0, 0.2, -0.35], lit: 1.4, tone: '#101a26' },
  rose: { src: 'rose', wide: [0.5, 0.5, 1], tall: [0.7, 0.5, 1], ink: 'dark', shade: [0, 0, 0], lit: 0.25, tone: '#c4b4b0' },
  aurora: { src: 'aurora', wide: [0.5, 0.2, 1.06], tall: [0.36, 0.5, 1], ink: 'light', flow: { to: [0.022, 0.01], much: 1, fast: 0.07, from: 0.66, full: 0.4 }, shade: [0.14, 0.4, 0.48], lit: 0.9, tone: '#33305c' },
  water: { src: 'water', wide: [0.5, 0.5, 1], tall: [0.5, 0.5, 1], ink: 'dark', flow: { to: [0.02, 0.014], much: 1, fast: 0.1, from: 0, full: 0.01 }, shade: [0, 0, 0], lit: 0.12, tone: '#ececec' },
  columns: { src: 'columns', wide: [0.5, 0.55, 1], tall: [0.3, 0.6, 1.02], ink: 'light', shade: [0.24, 0.4, 0.42], lit: 0.9, tone: '#4a4a4a' },
  palantir: { src: 'palantir', wide: [0.5, 0.5, 1], tall: [0.5, 0, 1.15], ink: 'light', flow: { to: [0.004, -0.03], much: 1, fast: 0.1, from: 0.66, full: 0.56 }, shade: [0, 0.3, 0.39], lit: 0.6, tone: '#1a0806' },
} satisfies Record<string, Place>;
export type PlaceName = keyof typeof PLACES;
