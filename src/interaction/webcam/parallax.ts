/**
 * From a tracked face to camera movement and a pointer.
 *
 * The camera follows where the head is, as if the screen were a window: lean
 * right and it moves right, come closer and it moves in. The pointer that
 * chooses objects uses a spot in front of the face instead, so that turning
 * the head moves it as well as leaning does.
 *
 * Distances from the tracker are in centimetres, in the camera's axes: x to
 * the right of the picture (the visitor's left), y up, z towards the visitor's
 * screen from far away, so it is negative and grows as they come closer.
 *
 * Smoothing: Casiez, Roussel, Vogel, "1€ Filter: A Simple Speed-based Low-pass
 * Filter for Noisy Input in Interactive Systems" (CHI 2012).
 */
export interface HeadReading {
  /** Head position in cm, from the visitor's side: right, up, towards the screen. */
  x: number;
  y: number;
  z: number;
  /** How far the spot in front of the face is from the head, in cm. */
  aimX: number;
  aimY: number;
}

/** Camera movement in metres. */
export interface Offset {
  x: number;
  y: number;
  z: number;
}

/** -1 to 1 covers every object on the desk. Right and up are positive. */
export interface Pointer {
  x: number;
  y: number;
}

/** Furthest the camera goes, in metres. The layout is checked at these. */
export const X_LIMIT = 0.18;
export const Y_LIMIT = 0.12;
export const Z_LIMIT = 0.1;
/** Head movement in cm that is ignored, so sitting still keeps the view still. */
export const DEAD_ZONE_CM = 0.5;
// Leaning about 10 cm sideways or closer, or 6 cm up, reaches the limits.
const X_GAIN = 0.019;
const Y_GAIN = 0.02;
const Z_GAIN = 0.0105;

const AIM_REACH_CM = 12;
const POINTER_X_CM = 6;
const POINTER_Y_CM = 3.4;
const POINTER_LIMIT = 1.4;

const clamp = (v: number, limit: number): number =>
  Math.max(-limit, Math.min(limit, v));

const past = (v: number, zone: number): number =>
  Math.abs(v) <= zone ? 0 : v - Math.sign(v) * zone;

/** Reads MediaPipe's facial transformation matrix (column by column, in cm). */
export const readHead = (m: readonly number[]): HeadReading => ({
  // `|| 0` also turns -0 into 0.
  x: -(m[12] ?? 0) || 0,
  y: m[13] ?? 0,
  z: m[14] ?? 0,
  aimX: -(m[8] ?? 0) * AIM_REACH_CM || 0,
  aimY: (m[9] ?? 0) * AIM_REACH_CM,
});

export const headToOffset = (
  head: HeadReading,
  rest: HeadReading,
): Offset => ({
  x: clamp(past(head.x - rest.x, DEAD_ZONE_CM) * X_GAIN, X_LIMIT),
  y: clamp(past(head.y - rest.y, DEAD_ZONE_CM) * Y_GAIN, Y_LIMIT),
  z: clamp(past(rest.z - head.z, DEAD_ZONE_CM) * Z_GAIN, Z_LIMIT),
});

export const headToPointer = (
  head: HeadReading,
  rest: HeadReading,
): Pointer => ({
  x: clamp(
    (head.x + head.aimX - rest.x - rest.aimX) / POINTER_X_CM,
    POINTER_LIMIT,
  ),
  y: clamp(
    (head.y + head.aimY - rest.y - rest.aimY) / POINTER_Y_CM,
    POINTER_LIMIT,
  ),
});

export interface OneEuroParams {
  minCutoff: number;
  beta: number;
  dCutoff: number;
}

export interface OneEuroState {
  xPrev: number | null;
  dxPrev: number;
  tPrev: number;
}

const alpha = (dt: number, cutoff: number): number => {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
};

/**
 * One-Euro filter single-channel step. Mutates the state ref and returns the
 * filtered value. `t` is an absolute timestamp (seconds); dt is computed
 * internally so callers don't need to track it separately.
 */
export const applyOneEuro = (
  raw: number,
  state: OneEuroState,
  t: number,
  params: OneEuroParams,
): number => {
  if (state.xPrev === null) {
    state.xPrev = raw;
    state.dxPrev = 0;
    state.tPrev = t;
    return raw;
  }
  const dt = Math.max(1e-6, t - state.tPrev);
  const dx = (raw - state.xPrev) / dt;
  const aD = alpha(dt, params.dCutoff);
  const dxHat = aD * dx + (1 - aD) * state.dxPrev;
  const cutoff = params.minCutoff + params.beta * Math.abs(dxHat);
  const aX = alpha(dt, cutoff);
  const xHat = aX * raw + (1 - aX) * state.xPrev;
  state.xPrev = xHat;
  state.dxPrev = dxHat;
  state.tPrev = t;
  return xHat;
};

// In cm: steady while the head is still, quick once it moves.
const SMOOTHING: OneEuroParams = { minCutoff: 1, beta: 0.08, dCutoff: 1 };

const KEYS = ['x', 'y', 'z', 'aimX', 'aimY'] as const;

const map = (f: (key: (typeof KEYS)[number]) => number): HeadReading => ({
  x: f('x'),
  y: f('y'),
  z: f('z'),
  aimX: f('aimX'),
  aimY: f('aimY'),
});

/** How long the visitor sits still at the start, in seconds. */
export const SETTLE_S = 0.7;
/** A face gone this long may come back in another seat, so it starts over. */
export const FORGET_S = 1.5;
/**
 * A slow computer looks about once a second, and misses a picture or two when
 * the head turns fast. That alone is not long gone.
 */
export const FORGET_PICTURES = 5;
// People sink into their chair. Close to rest, "rest" follows them slowly.
const DRIFT_S = 25;
const DRIFT_RANGE_CM = 2;

export interface HeadUpdate {
  offset: Offset;
  /** Null until the resting position is known. */
  pointer: Pointer | null;
}

/** Follows one visitor. Call `see` for each picture, with `null` for no face. */
export const createHeadFollower = () => {
  let rest: HeadReading | null = null;
  let filters: Record<(typeof KEYS)[number], OneEuroState> | null = null;
  let samples: HeadReading[] = [];
  let since = 0;
  let lastSeen = 0;
  let lostSince: number | null = null;
  let missed = 0;

  const startOver = (t: number): void => {
    rest = null;
    samples = [];
    since = t;
    const channel = (): OneEuroState => ({ xPrev: null, dxPrev: 0, tPrev: 0 });
    filters = {
      x: channel(),
      y: channel(),
      z: channel(),
      aimX: channel(),
      aimY: channel(),
    };
  };

  /** `t` in seconds. Returns null while there is no face. */
  return (reading: HeadReading | null, t: number): HeadUpdate | null => {
    if (!reading) {
      lostSince ??= t;
      missed += 1;
      return null;
    }
    // Only pictures without a face count: a slow computer just sends fewer.
    const isForgotten =
      lostSince !== null &&
      t - lostSince > FORGET_S &&
      missed >= FORGET_PICTURES;
    if (!filters || isForgotten) {
      startOver(t);
    }
    lostSince = null;
    missed = 0;
    const dt = Math.min(0.2, Math.max(0, t - lastSeen));
    lastSeen = t;
    const head = map((k) => applyOneEuro(reading[k], filters![k], t, SMOOTHING));
    if (!rest) {
      samples.push(head);
      if (t - since >= SETTLE_S) {
        rest = map(
          (k) => samples.reduce((sum, s) => sum + s[k], 0) / samples.length,
        );
      }
      return { offset: { x: 0, y: 0, z: 0 }, pointer: null };
    }
    const from = rest;
    if (KEYS.every((k) => Math.abs(head[k] - from[k]) < DRIFT_RANGE_CM)) {
      rest = map((k) => from[k] + ((head[k] - from[k]) * dt) / DRIFT_S);
    }
    return { offset: headToOffset(head, rest), pointer: headToPointer(head, rest) };
  };
};
