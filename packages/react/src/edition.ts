import type { OrbColors } from './colors';
import type { Motion } from './render/motion';
import type { UniformValue } from './render/renderer';
import type { OrbPreset, StateTables } from './state';

/**
 * An edition: another marble drawn by the same engine (the springs, the voice, the one shared context, the adaptive
 * resolution), with its own shader, parameters and reactions. The state and emotion names never change, so an app
 * swaps one marble for another without touching its agent. Editions ship as their own entry points: the main
 * package carries none of their code.
 */
export interface Edition {
  readonly name: string;
  /** Its fragment shader; it may read `uNoise`, a 32³ repeating texture of random RGBA. */
  readonly fragment: string;
  /** The colors it wears when no palette is given. */
  readonly colors: OrbColors;
  readonly tables: StateTables;
  /** The box's half width in marble radii, at a CSS size: above 1 leaves room inside the box for its light. */
  frame(cssSize: number): number;
  /** One marble's own moving parts (its clocks, where it looks). */
  createLook(host: HTMLElement): EditionLook;
  /** The picture shown until the shader draws, and where WebGL2 is missing. */
  fallback(colors: OrbColors, preset: OrbPreset): string;
}

export interface EditionLook {
  step(m: Motion, x: Record<string, number>, dt: number, still: boolean, inward: boolean): void;
  uniforms(m: Motion, x: Record<string, number>, view: EditionView, out: Record<string, UniformValue>): Record<string, UniformValue>;
  /** Follow the pointer, where the edition can. */
  setWatch(watch: boolean): void;
  dispose(): void;
}

export interface EditionView {
  /** The marble's CSS size and its canvas's side in device px. */
  css: number;
  side: number;
  /** The small-size factor, 0–1. */
  k: number;
  still: boolean;
  /** The `halo` prop's strength, 0–1.5. */
  halo: number;
}
