import type { ReadingPose } from '@/interaction/camera-dock/pose';

// Dockable object kinds (§5.5). The non-dockable pair (globe, pinboard)
// does not appear here — they route directly to the 2D PanelFrame.
export type DockableKind =
  | 'projectBook'
  | 'heroBook'
  | 'contactCard'
  | 'skillsCatalog';

// Every dockable lands on the camera's line of sight, facing it. The camera
// sits at (0, 1.5, 2.2) and looks at (0, 0.9, 0), i.e. down by ~15.3 degrees;
// an object on that line with its reading face turned back along it is seen
// square-on.
const CAMERA_Y = 1.5;
const CAMERA_Z = 2.2;
export const HOME_CAMERA_POSITION = [0, CAMERA_Y, CAMERA_Z] as const;
const VIEW_PITCH = Math.atan2(CAMERA_Y - 0.9, CAMERA_Z);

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
    position: onSightLine(0.56, -0.08),
    rotation: [FACE_UP_TO_CAMERA, 0, 0],
    surfaceNode: 'heroBook:page',
    domSize: { w: 470, h: 598 },
  },

  // Small object, so it comes closest. Portrait, like the card itself.
  contactCard: {
    position: onSightLine(0.36),
    rotation: [FACE_UP_TO_CAMERA, 0, 0],
    surfaceNode: 'contactCard:face',
    domSize: { w: 340, h: 510 },
  },

  // Presents the drawer face. The index card is taller than the drawer.
  skillsCatalog: {
    position: onSightLine(0.5),
    rotation: [FACE_FRONT_TO_CAMERA, 0, 0],
    surfaceNode: 'skillsCatalog:drawer',
    domSize: { w: 520, h: 420 },
  },
} as const;
