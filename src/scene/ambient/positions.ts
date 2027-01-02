import { DESK_MAT, PLANT_STAND } from '@/scene/room/layout';

/**
 * World-space anchors for the small objects, in metres. The desk top is at
 * y = 0.79; each y is the surface plus half the object's height, because the
 * primitives are built around their centres.
 */

// Cup origin is the cylinder's centre, so y = desk surface + half cup height.
export const COFFEE_CUP_POSITION: [number, number, number] = [-0.36, 0.825, 0.02];

// Plant: on a low stand on the floor, in the gap between the window bay and
// the bookshelf. The origin is the centre of the 0.20 m pot.
export const PLANT_POSITION: [number, number, number] = [
  PLANT_STAND.position[0],
  PLANT_STAND.height + 0.1,
  PLANT_STAND.position[2],
];

// Pen: centred-ish within the desk footprint, tilted 25° around Y so it
// doesn't read as perfectly-aligned-with-desk-edge (which looks staged).
export const PEN_POSITION: [number, number, number] = [
  -0.36,
  DESK_MAT.top + 0.004,
  0.5,
];

// Contact card: stray letterpress card in the front-centre card row
// (brief §5.3). Dockable via `useDockDriver(POSES.contactCard)` — the
// resting anchor here is the home pose the driver returns to on close.
// The mesh origin is at the card's planar top face for UV stability, so
// the y-coordinate is the desk mat plus a sliver for z-fight avoidance.
export const CONTACT_CARD_POSITION: [number, number, number] = [
  0.27,
  DESK_MAT.top + 0.00175,
  0.56,
];
export const CONTACT_CARD_ROTATION: [number, number, number] = [
  0,
  (-7 * Math.PI) / 180,
  0,
];

// (width, thickness, depth) in metres. Footprint matches brief §5.3:
// ~0.10 × 0.15 m card with a 3.5 mm bevelled thickness.
export const CONTACT_CARD_SIZE: [number, number, number] = [0.1, 0.0035, 0.15];
