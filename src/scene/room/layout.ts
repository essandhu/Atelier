import layout from '@/scene/room/layout.json';
import lightScale from '@/scene/room/light-scale.json';
import type { TimeOfDayState } from '@/time-of-day/types';

/**
 * The room as Blender builds it. `layout.json` is read both here and by
 * `scripts/blender/room.py`, so the desk, walls and window the site lights
 * live are the ones the soft light was baked for. Changing a value means
 * rebuilding the model and the bakes.
 */
export type Vec3 = [number, number, number];

const vec3 = (v: readonly number[]): Vec3 => [v[0]!, v[1]!, v[2]!];

export const DESK_TOP_Y = layout.deskTopY;
export const DESK = layout.desk;
export const DESK_MAT = {
  centre: [layout.deskMat.centre[0]!, layout.deskMat.centre[1]!] as const,
  size: [layout.deskMat.size[0]!, layout.deskMat.size[1]!] as const,
  /** Height of its upper side. */
  top: layout.deskTopY + layout.deskMat.thickness,
};
const radians = (degrees: number): number => (degrees * Math.PI) / 180;
/** Where the open book lies. Its rest is part of the room model. */
export const BOOK_REST = {
  position: vec3(layout.bookRest.position),
  rotation: [
    radians(layout.bookRest.tiltDeg),
    radians(layout.bookRest.yawDeg),
    0,
  ] as Vec3,
};
export const BACK_WALL_Z = layout.backWallZ;
export const WALL_HEIGHT = layout.wallHeight;
export const WINDOW = {
  ...layout.window,
  position: vec3(layout.window.position),
  yaw: (layout.window.yawDeg * Math.PI) / 180,
};
export const BOOKSHELF = {
  position: vec3(layout.bookshelf.position),
  size: vec3(layout.bookshelf.size),
};
export const PLANT_STAND = {
  position: vec3(layout.plantStand.position),
  height: layout.plantStand.height,
  radius: layout.plantStand.radius,
};
export const LAMP_BASE = vec3(layout.lamp.base);
export const LAMP_BULB = vec3(layout.lamp.bulb);
// Warm tungsten. The lamp is its own light source, so its colour must not
// follow the window: at night that would black out the whole scene.
export const LAMP_COLOR = layout.lamp.color;

export interface LightSetup {
  sun: string;
  sunEnergy: number;
  sunElevationDeg: number;
  sky: string;
  skyEnergy: number;
  /** Light bounced from the rest of the room. Baked only. */
  fill: string;
  fillWatts: number;
  lampWatts: number;
}

export const lightSetup = (state: TimeOfDayState): LightSetup =>
  layout.light[state];

/** Direction the sunlight travels: in through the window, across the desk. */
export const sunDirection = (state: TimeOfDayState): Vec3 => {
  const [x, z] = layout.light.sunDirection as [number, number];
  const fall = Math.tan((lightSetup(state).sunElevationDeg * Math.PI) / 180);
  const length = Math.hypot(x, fall, z);
  return [x / length, -fall / length, z / length];
};

/**
 * `lightMapIntensity` for a baked state. The file holds light relative to the
 * brightest value in the bake, and Blender stores it divided by pi.
 */
export const lightmapIntensity = (state: TimeOfDayState): number =>
  Math.PI * (lightScale as Record<TimeOfDayState, number>)[state];
