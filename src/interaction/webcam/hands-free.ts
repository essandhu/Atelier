import type { Pointer } from '@/interaction/webcam/parallax';

/**
 * Choosing, opening, scrolling and closing with the head alone. Everything is
 * chosen by holding still on it until its ring has filled.
 */

/** Seconds of holding still until something is chosen. */
export const HOLD_S = 1.5;
/** The ring waits this long before it starts to fill. */
const GRACE_S = 0.35;
/** Nothing can be chosen this long after a page opens or closes. */
export const PAUSE_S = 0.8;
/** Moving faster than this is looking around, not holding still. */
const STILL_SPEED = 0.7;
/** How far the head must move before what it already rests on can open. */
const WAKE_DISTANCE = 0.35;
/** Level, for reading: no scrolling. */
const LEVEL = 0.4;
const SIDE = 0.7;
const SIDE_LEAVE = 0.55;
/** In pixels a second. */
export const TOP_SCROLL_SPEED = 560;

/** Where an object is on the screen, in pixels. */
export interface Spot {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export type Place =
  /** Objects to choose from. */
  | { kind: 'desk'; spots: readonly Spot[] }
  /** A button at one side or both, reached by turning there; the rest scrolls. */
  | { kind: 'page'; left?: string; right?: string }
  /** Something is moving, so nothing can be chosen. */
  | { kind: 'busy' };

export interface HandsFreeResult {
  chosen: string | null;
  /** 0 to 1, how full the ring is. */
  progress: number;
  /** True once, when the ring is full. */
  isConfirmed: boolean;
  /** Pixels a second, down the page. */
  scroll: number;
}

const middle = (a: number, b: number): number => (a + b) / 2;

/** The pointer on the screen: its range covers all the objects. */
export const pointerOnScreen = (
  pointer: Pointer,
  spots: readonly Spot[],
): [number, number] => {
  const xs = spots.map((s) => middle(s.left, s.right));
  const ys = spots.map((s) => middle(s.top, s.bottom));
  const span = (v: number[], t: number): number => {
    const low = Math.min(...v);
    const high = Math.max(...v);
    return middle(low, high) + (t * (high - low)) / 2;
  };
  return [span(xs, pointer.x), span(ys, -pointer.y)];
};

const distance = (spot: Spot, x: number, y: number): number => {
  const outside = Math.hypot(
    Math.max(spot.left - x, 0, x - spot.right),
    Math.max(spot.top - y, 0, y - spot.bottom),
  );
  const fromMiddle = Math.hypot(
    middle(spot.left, spot.right) - x,
    middle(spot.top, spot.bottom) - y,
  );
  return outside + fromMiddle * 0.3;
};

/** The nearest object. It keeps the current one until another is clearly nearer. */
export const nearestSpot = (
  pointer: Pointer,
  spots: readonly Spot[],
  current: string | null,
): string | null => {
  if (spots.length === 0) return null;
  const [x, y] = pointerOnScreen(pointer, spots);
  const ranked = spots
    .map((s) => ({
      id: s.id,
      far: distance(s, x, y) * (s.id === current ? 0.75 : 1),
    }))
    .sort((a, b) => a.far - b.far);
  return ranked[0]!.id;
};

const NOTHING: HandsFreeResult = {
  chosen: null,
  progress: 0,
  isConfirmed: false,
  scroll: 0,
};

export const createHandsFree = () => {
  let placeKey = '';
  let placeSince = 0;
  let chosen: string | null = null;
  let held = 0;
  let isAwake = false;
  let wokeFrom: Pointer | null = null;
  let last: Pointer | null = null;
  let speed = 0;
  let lastT = 0;

  const begin = (key: string, t: number): void => {
    placeKey = key;
    placeSince = t;
    chosen = null;
    held = 0;
    isAwake = false;
    wokeFrom = null;
  };

  /** `t` in seconds. `pointer` is null while no face is seen. */
  return (
    pointer: Pointer | null,
    place: Place,
    t: number,
  ): HandsFreeResult => {
    const sinceLast = Math.max(0, t - lastT);
    // One picture counts for half a second of holding still at most.
    const dt = Math.min(0.5, sinceLast);
    lastT = t;
    const key =
      place.kind === 'page' ? `page ${place.left} ${place.right}` : place.kind;
    if (key !== placeKey) begin(key, t);
    if (!pointer) {
      // On a page, a quick turn of the head can lose the face for a moment, and
      // carries on. At the desk someone else may sit down, so it starts over.
      if (place.kind === 'page') {
        chosen = null;
        held = 0;
      } else {
        begin(key, t);
      }
      last = null;
      return NOTHING;
    }
    const moved = last ? Math.hypot(pointer.x - last.x, pointer.y - last.y) : 0;
    last = pointer;
    if (sinceLast > 0) {
      speed += (moved / sinceLast - speed) * Math.min(1, sinceLast * 8);
    }
    if (place.kind === 'busy') return NOTHING;

    const before = chosen;
    let scroll = 0;
    if (place.kind === 'desk') {
      chosen = nearestSpot(pointer, place.spots, chosen);
      wokeFrom ??= pointer;
      // Just sitting there must not open whatever the head happens to face.
      isAwake ||=
        (before !== null && chosen !== before) ||
        Math.hypot(pointer.x - wokeFrom.x, pointer.y - wokeFrom.y) >
          WAKE_DISTANCE;
    } else {
      const aside = Math.abs(pointer.x);
      const there = pointer.x > 0 ? place.right : place.left;
      // The head may still be turned to the object that was just opened.
      isAwake ||= Math.abs(pointer.y) < LEVEL && (!there || aside < SIDE_LEAVE);
      const isAside = aside > (chosen ? SIDE_LEAVE : SIDE);
      chosen = isAwake && isAside ? (there ?? null) : null;
      if (isAwake && !chosen) {
        const tilt = Math.min(
          1,
          Math.max(0, Math.abs(pointer.y) - LEVEL) / 0.7,
        );
        scroll = -Math.sign(pointer.y) * tilt * tilt * TOP_SCROLL_SPEED || 0;
      }
    }

    const isPaused = t - placeSince < PAUSE_S;
    if (isPaused) scroll = 0;
    if (chosen !== before || chosen === null || !isAwake || isPaused) held = 0;
    else if (speed < STILL_SPEED) held += dt;
    else held = Math.max(0, held - dt * 2);

    const progress = Math.min(1, Math.max(0, (held - GRACE_S) / HOLD_S));
    const result = { chosen, progress, isConfirmed: progress >= 1, scroll };
    // Opens once; what opens changes the place, which starts over.
    if (result.isConfirmed) begin(key, t);
    return result;
  };
};
