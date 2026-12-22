import { useMarble, type OrbAudioSource, type TalkingMarbleProps } from '../TalkingMarble';
import { palantir, type PalantirPreset } from './edition';

export { palantirColors, type PalantirPreset } from './edition';
export type { OrbAudioSource };

export interface PalantirMarbleProps extends Omit<TalkingMarbleProps, 'presets'> {
  /** Your own states and emotions, merged over the Palantir's by name; they may use its own parameters (`eye`, `fire`, …). */
  presets?: Record<string, PalantirPreset>;
  /** The Eye follows the visitor's pointer while it is open. Default false. */
  watch?: boolean;
}

/**
 * The Palantir: Talking Marble's special edition, a seeing-stone of black crystal with a fire in its heart.
 * The same props, states and emotions as `TalkingMarble`, so it drops into the same place in a voice app.
 */
export function PalantirMarble({ watch = false, ...props }: PalantirMarbleProps) {
  return useMarble(props, palantir, watch);
}
