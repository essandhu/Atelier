import { INDEX_CARD } from '@/scene/skills/positions';
import type { ReadingPose } from '@/interaction/camera-dock/pose';

// Dockable object kinds (§5.5). The non-dockable pair (globe, pinboard)
// does not appear here — they route directly to the 2D PanelFrame.
export type DockableKind =
  | 'projectBook'
  | 'heroBook'
  | 'contactCard'
  | 'skillsCatalog';

// Every dockable lands on the camera's line of sight, facing it. The camera
// looks down at the desk by about 15 degrees;
// an object on that line with its reading face turned back along it is seen
// square-on.
const CAMERA_Y = 1.46;
const CAMERA_Z = 1.98;
const TARGET_Y = 0.92;
export const HOME_CAMERA_POSITION: [number, number, number] = [
  0,
  CAMERA_Y,
  CAMERA_Z,
];
export const HOME_CAMERA_TARGET: [number, number, number] = [0, TARGET_Y, 0];
const VIEW_PITCH = Math.atan2(CAMERA_Y - TARGET_Y, CAMERA_Z);

const onSightLine = (
  distance: number,
  x = 0,
): [number, number, number] => [
  x,
  CAMERA_Y - Math.sin(VIEW_PITCH) * distance,
  CAMERA_Z - Math.cos(VIEW_PITCH) * distance,
];

// For reading faces whose normal is local +Y (books and the contact card lie
// flat at rest): stand them up to face the camera.
const FACE_UP_TO_CAMERA = Math.PI / 2 - VIEW_PITCH;
// For reading faces whose normal is already local +Z (the catalog drawer).
const FACE_FRONT_TO_CAMERA = -VIEW_PITCH;

/** Where to put the origin so that `surface` comes to lie at `at`. */
const withSurfaceAt = (
  at: [number, number, number],
  surface: readonly [number, number, number],
  pitch: number,
): [number, number, number] => {
  const [x, y, z] = surface;
  return [
    at[0] - x,
    at[1] - (y * Math.cos(pitch) - z * Math.sin(pitch)),
    at[2] - (y * Math.sin(pitch) + z * Math.cos(pitch)),
  ];
};

export const POSES: Record<DockableKind, ReadingPose> = {
  // Aspect matches the 0.19 x 0.15 m page so text stays inside the book.
  projectBook: {
    position: onSightLine(0.42),
    rotation: [FACE_UP_TO_CAMERA, 0, 0],
    surfaceNode: 'projectBook:page',
    domSize: { w: 590, h: 462 },
  },

  // Shifted left so the right-hand page, which carries the text, is centred.
  heroBook: {
    position: onSightLine(0.55, -0.1),
    rotation: [FACE_UP_TO_CAMERA, 0, 0],
    surfaceNode: 'heroBook:page',
    domSize: { w: 450, h: 688 },
  },

  // Small object, so it comes closest. Portrait, like the card itself.
  contactCard: {
    position: onSightLine(0.31),
    rotation: [FACE_UP_TO_CAMERA, 0, 0],
    surfaceNode: 'contactCard:face',
    domSize: { w: 340, h: 510 },
  },

  // Presents the index card that stands up out of the top drawer. Only that
  // drawer stays in view, under the card.
  skillsCatalog: {
    position: withSurfaceAt(
      onSightLine(0.39),
      INDEX_CARD.centreWhenOpen,
      FACE_FRONT_TO_CAMERA,
    ),
    surface: INDEX_CARD.centreWhenOpen,
    rotation: [FACE_FRONT_TO_CAMERA, 0, 0],
    surfaceNode: 'skillsCatalog:card',
    domSize: { w: 620, h: 394 },
  },
} as const;
