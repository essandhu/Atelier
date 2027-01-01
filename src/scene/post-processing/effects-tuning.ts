import { presets, type ColorGradePreset } from '@/time-of-day/presets';
import type { TimeOfDayState } from '@/time-of-day/types';

export interface EffectsParams {
  bloomStrength: number;
  luminanceThreshold: number;
  caOffset: [number, number];
  noiseOpacity: number;
  noiseAnimated: boolean;
  colorGrade: ColorGradePreset;
  /** Stops, applied by the tone mapping. */
  exposure: number;
}

/* Base CA offset for evening/night. Morning and day taper to ~40%. Mostly
   sideways: the desk's joints run across, and a vertical offset turns those
   thin dark lines magenta. */
const CA_BASE: [number, number] = [0.0003, 0.00006];

const caScaleFor = (state: TimeOfDayState): number => {
  if (state === 'morning' || state === 'day') return 0.4;
  return 1.0;
};

// Bloom runs on unclamped light, before tone mapping. Paper in direct sun
// reaches about 1, so these pick out only the sky, the bulb and glints.
const luminanceThresholdFor = (
  focus: 'lamp' | 'window' | 'both',
): number => {
  if (focus === 'lamp') return 2.2;
  if (focus === 'window') return 2;
  return 1.5;
};

const baseNoiseOpacity = 0.06;

export const effectsParamsFor = (
  state: TimeOfDayState,
  reducedMotion: boolean,
): EffectsParams => {
  const preset = presets[state];
  const caScale = caScaleFor(state);
  const noiseOpacity = reducedMotion ? baseNoiseOpacity * 0.5 : baseNoiseOpacity;
  return {
    bloomStrength: preset.bloomStrength,
    luminanceThreshold: luminanceThresholdFor(preset.bloomFocus),
    caOffset: [CA_BASE[0] * caScale, CA_BASE[1] * caScale],
    noiseOpacity,
    noiseAnimated: !reducedMotion,
    colorGrade: preset.colorGrade,
    exposure: preset.exposure,
  };
};
