import { DESK_MAT, DESK_TOP_Y, PLANT_STAND } from '@/scene/room/layout';

/**
 * World-space anchors for the small objects, in metres. Each model's origin is
 * where it touches the surface it stands on.
 */
export const COFFEE_CUP_POSITION: [number, number, number] = [
  -0.37,
  DESK_TOP_Y,
  0.0,
];

// Plant: on a low stand on the floor, in the gap between the window bay and
// the bookshelf.
export const PLANT_POSITION: [number, number, number] = [
  PLANT_STAND.position[0],
  PLANT_STAND.height,
  PLANT_STAND.position[2],
];

// Pen: centred-ish within the desk footprint, tilted 25° around Y so it
// doesn't read as perfectly-aligned-with-desk-edge (which looks staged).
export const PEN_POSITION: [number, number, number] = [
  -0.36,
  DESK_MAT.top,
  0.5,
];
// Turned out of line with the desk, so it does not look laid out.
export const PEN_YAW = (25 * Math.PI) / 180;

// Contact card: stray letterpress card in the front-centre card row
// (brief §5.3). Dockable via `useDockDriver(POSES.contactCard)` — the
// resting anchor here is the home pose the driver returns to on close.
// The origin is the middle of the card's face, one thickness above the mat.
export const CONTACT_CARD_POSITION: [number, number, number] = [
  0.27,
  DESK_MAT.top + 0.0028,
  0.56,
];
export const CONTACT_CARD_ROTATION: [number, number, number] = [
  0,
  (-7 * Math.PI) / 180,
  0,
];

// (width, thickness, depth) in metres. Footprint matches brief §5.3:
// ~0.10 × 0.15 m card, 2.6 mm thick.
export const CONTACT_CARD_SIZE: [number, number, number] = [0.1, 0.0026, 0.15];
