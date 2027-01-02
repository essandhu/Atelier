import { DESK_TOP_Y } from '@/scene/room/layout';

/**
 * The card catalogue stands at the back of the desk, turned a little towards
 * the visitor so the labels on its drawers can be read from the desk view.
 * The origin is under the middle of the cabinet.
 */
export const SKILLS_CATALOG_POSITION: [number, number, number] = [
  0.35,
  DESK_TOP_Y,
  -0.17,
];
export const SKILLS_CATALOG_ROTATION: [number, number, number] = [
  0,
  (-8 * Math.PI) / 180,
  0,
];

/** Width, height and depth, as in the asset contract. */
export const SKILLS_CATALOG_SIZE: [number, number, number] = [0.3, 0.17, 0.19];

/**
 * The index card, as `build_skills_catalog.py` prints it: its size, and where
 * its middle is once `open` has stood it up on the top drawer.
 */
export const INDEX_CARD = {
  size: [0.264, 0.168],
  centreWhenOpen: [0, 0.2437, 0.195],
} as const;
