import * as THREE from 'three';
import type { TimeOfDayState } from './types';
import { lightSetup } from '@/scene/room/layout';

export interface ColorGradePreset {
  hue: number;
  saturation: number;
  brightness: number;
  contrast: number;
}

/** Blender watts to three.js candela. */
const candela = (watts: number): number => watts / (4 * Math.PI);

export interface TimeOfDayPreset {
  /** Soft light on the room and desk. */
  lightmap: string;
  /** Surroundings seen from the desk, for reflections and moving objects. */
  environment: string;
  /** Camera exposure, in stops. */
  exposure: number;
  windowColor: THREE.Color;
  windowIntensity: number;
  lampIntensity: number;
  lampEmissionStrength: number;
  bloomStrength: number;
  bloomFocus: 'lamp' | 'window' | 'both';
  ambientTint: THREE.Color;
  dustMoteOpacity: number;
  liveActivityEmissionWarmth: number;
  colorGrade: ColorGradePreset;
}

/* Sun, sky and lamp strength come from the layout file the bake reads, so the
   live light always matches the baked light. */
const evening: TimeOfDayPreset = {
  lightmap: '/scene/lightmaps/evening.webp',
  environment: '/scene/lightmaps/evening.hdr',
  exposure: 0.45,
  windowColor: new THREE.Color('#f7a062'),
  windowIntensity: lightSetup('evening').skyEnergy,
  lampIntensity: candela(lightSetup('evening').lampWatts),
  lampEmissionStrength: 13,
  bloomStrength: 0.5,
  bloomFocus: 'both',
  ambientTint: new THREE.Color('#2a1d18'),
  dustMoteOpacity: 0.35,
  liveActivityEmissionWarmth: 0.4,
  colorGrade: {
    hue: 0,
    saturation: 0.04,
    brightness: 0,
    contrast: 0.06,
  },
};

const morning: TimeOfDayPreset = {
  lightmap: '/scene/lightmaps/morning.webp',
  environment: '/scene/lightmaps/morning.hdr',
  exposure: 0.1,
  windowColor: new THREE.Color('#c8d9f0'),
  windowIntensity: lightSetup('morning').skyEnergy,
  lampIntensity: candela(lightSetup('morning').lampWatts),
  lampEmissionStrength: 1.6,
  bloomStrength: 0.3,
  bloomFocus: 'window',
  ambientTint: new THREE.Color('#1c2230'),
  dustMoteOpacity: 0.25,
  liveActivityEmissionWarmth: -0.15,
  colorGrade: {
    hue: 0,
    saturation: 0.06,
    brightness: 0.02,
    contrast: 0,
  },
};

const day: TimeOfDayPreset = {
  lightmap: '/scene/lightmaps/day.webp',
  environment: '/scene/lightmaps/day.hdr',
  exposure: -0.1,
  windowColor: new THREE.Color('#eaf0f7'),
  windowIntensity: lightSetup('day').skyEnergy,
  lampIntensity: candela(lightSetup('day').lampWatts),
  lampEmissionStrength: 0.7,
  bloomStrength: 0.2,
  bloomFocus: 'window',
  ambientTint: new THREE.Color('#252a31'),
  dustMoteOpacity: 0.2,
  liveActivityEmissionWarmth: 0,
  colorGrade: {
    hue: 0,
    saturation: 0.1,
    brightness: 0.01,
    contrast: 0,
  },
};

const night: TimeOfDayPreset = {
  lightmap: '/scene/lightmaps/night.webp',
  environment: '/scene/lightmaps/night.hdr',
  exposure: 0.8,
  windowColor: new THREE.Color('#1a1e2a'),
  windowIntensity: lightSetup('night').skyEnergy,
  lampIntensity: candela(lightSetup('night').lampWatts),
  lampEmissionStrength: 17,
  bloomStrength: 0.65,
  bloomFocus: 'lamp',
  ambientTint: new THREE.Color('#120f16'),
  dustMoteOpacity: 0.4,
  liveActivityEmissionWarmth: 0.5,
  colorGrade: {
    hue: 0,
    saturation: 0.05,
    brightness: 0,
    contrast: 0.06,
  },
};

export const presets: Record<TimeOfDayState, TimeOfDayPreset> = {
  morning,
  day,
  evening,
  night,
};
