'use client';

// Camera-dock spring driver (§5.5). Pure-math `step()` + thin R3F hook.
//
// Motion model: critically-damped harmonic oscillator with τ (tau) = 150 ms.
// 95 % of the way is covered in ~4.7τ ≈ 700 ms — matching
// `durations.cameraDock` in `@/ui/motion/tokens`. The last centimetres take
// about as long again, so the page opens once the object is close enough to
// read (`hasArrived`), while it is still coming to rest. We integrate with a
// symplectic-Euler step on the acceleration:
//   a = (target - x) / τ² − (2 · v) / τ
//   v_new = v + a · dt
//   x_new = x + v_new · dt
// This form is only stable for small dt, so a long frame is split into short
// steps that add up to the time that really passed. A slow device then shows
// fewer frames of the same move, not a longer move.
// Time beyond 3 s (a tab coming back from the background) is dropped: the
// spring has settled by then.
//
// Rotation is driven with the same spring, component-wise on Euler angles.
// We do not interpolate as a quaternion — dock targets are small (<±30°)
// and authored component-wise in `poses.ts`, so per-axis easing reads the
// same as quaternion SLERP within tolerance.
//
// Settle criterion (ε = 0.001): distance(x, target) < ε AND |v| < ε. Both
// position and rotation must satisfy independently.
//
// Reduced-motion path (§11.5 "Dock → single-frame snap to pose"): return
// target pose, zero velocity, settled = true.

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { sceneStore, type PanelPhase } from '@/store/scene-store';

export interface DockState {
  position: [number, number, number];
  rotation: [number, number, number];
  velocityPosition: [number, number, number];
  velocityRotation: [number, number, number];
  settled: boolean;
}

export interface DockTarget {
  position: readonly [number, number, number];
  rotation: readonly [number, number, number];
}

// Spring constants — τ = 0.15 s, damping ratio = 1 (critically damped).
const TAU_SECONDS = 0.15;
const EPSILON = 0.001; // metres (and radians) for both distance + velocity
const ARRIVED = 0.02; // metres (and radians) from the pose
const MAX_STEP_MS = 34; // one step per frame down to 30 fps
const MAX_ELAPSED_MS = 3000; // the spring settles well inside this

// Which phases drive the spring. `docking` heads toward the pose; `closing`
// heads toward the home state (caller supplies the target). Other phases
// are no-ops — the driver freezes state.
const DRIVING_PHASES: readonly PanelPhase[] = ['docking', 'closing'];

export const makeInitialState = (
  position: readonly [number, number, number],
  rotation: readonly [number, number, number],
): DockState => ({
  position: [position[0], position[1], position[2]],
  rotation: [rotation[0], rotation[1], rotation[2]],
  velocityPosition: [0, 0, 0],
  velocityRotation: [0, 0, 0],
  settled: false,
});

const cloneState = (s: DockState): DockState => ({
  position: [s.position[0], s.position[1], s.position[2]],
  rotation: [s.rotation[0], s.rotation[1], s.rotation[2]],
  velocityPosition: [
    s.velocityPosition[0],
    s.velocityPosition[1],
    s.velocityPosition[2],
  ],
  velocityRotation: [
    s.velocityRotation[0],
    s.velocityRotation[1],
    s.velocityRotation[2],
  ],
  settled: s.settled,
});

const stepAxis = (
  x: number,
  v: number,
  target: number,
  dtSec: number,
): [number, number] => {
  // Critically-damped spring: a = (target - x) / τ² − 2v/τ
  const accel = (target - x) / (TAU_SECONDS * TAU_SECONDS) - (2 * v) / TAU_SECONDS;
  const vNew = v + accel * dtSec;
  const xNew = x + vNew * dtSec;
  return [xNew, vNew];
};

const magnitude3 = (v: readonly number[]): number =>
  Math.hypot(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);

const distance3 = (
  a: readonly number[],
  b: readonly number[],
): number => {
  const dx = (a[0] ?? 0) - (b[0] ?? 0);
  const dy = (a[1] ?? 0) - (b[1] ?? 0);
  const dz = (a[2] ?? 0) - (b[2] ?? 0);
  return Math.hypot(dx, dy, dz);
};

const integrate = (
  state: DockState,
  dtSec: number,
  target: DockTarget,
): DockState => {
  const [px, pvx] = stepAxis(
    state.position[0],
    state.velocityPosition[0],
    target.position[0],
    dtSec,
  );
  const [py, pvy] = stepAxis(
    state.position[1],
    state.velocityPosition[1],
    target.position[1],
    dtSec,
  );
  const [pz, pvz] = stepAxis(
    state.position[2],
    state.velocityPosition[2],
    target.position[2],
    dtSec,
  );

  const [rx, rvx] = stepAxis(
    state.rotation[0],
    state.velocityRotation[0],
    target.rotation[0],
    dtSec,
  );
  const [ry, rvy] = stepAxis(
    state.rotation[1],
    state.velocityRotation[1],
    target.rotation[1],
    dtSec,
  );
  const [rz, rvz] = stepAxis(
    state.rotation[2],
    state.velocityRotation[2],
    target.rotation[2],
    dtSec,
  );

  const position: [number, number, number] = [px, py, pz];
  const rotation: [number, number, number] = [rx, ry, rz];
  const velocityPosition: [number, number, number] = [pvx, pvy, pvz];
  const velocityRotation: [number, number, number] = [rvx, rvy, rvz];

  const posClose = distance3(position, target.position) < EPSILON;
  const rotClose =
    Math.abs(rotation[0] - target.rotation[0]) < EPSILON &&
    Math.abs(rotation[1] - target.rotation[1]) < EPSILON &&
    Math.abs(rotation[2] - target.rotation[2]) < EPSILON;
  const posVelLow = magnitude3(velocityPosition) < EPSILON;
  const rotVelLow = magnitude3(velocityRotation) < EPSILON;

  const settled = posClose && rotClose && posVelLow && rotVelLow;

  return {
    position: settled
      ? [target.position[0], target.position[1], target.position[2]]
      : position,
    rotation: settled
      ? [target.rotation[0], target.rotation[1], target.rotation[2]]
      : rotation,
    velocityPosition: settled ? [0, 0, 0] : velocityPosition,
    velocityRotation: settled ? [0, 0, 0] : velocityRotation,
    settled,
  };
};

/**
 * Pure-math integration. Freezes state when `phase` is supplied but not in
 * {docking, closing}; a consumer that wants to always integrate can omit it.
 */
export const step = (
  state: DockState,
  dtMs: number,
  target: DockTarget,
  reducedMotion: boolean,
  phase?: PanelPhase,
): DockState => {
  if (phase !== undefined && !DRIVING_PHASES.includes(phase)) {
    return cloneState(state);
  }

  if (reducedMotion) {
    return {
      position: [target.position[0], target.position[1], target.position[2]],
      rotation: [target.rotation[0], target.rotation[1], target.rotation[2]],
      velocityPosition: [0, 0, 0],
      velocityRotation: [0, 0, 0],
      settled: true,
    };
  }

  if (dtMs <= 0) return cloneState(state);

  const elapsedMs = Math.min(dtMs, MAX_ELAPSED_MS);
  const steps = Math.ceil(elapsedMs / MAX_STEP_MS);
  const dtSec = elapsedMs / steps / 1000;
  let next = state;
  for (let i = 0; i < steps; i++) {
    next = integrate(next, dtSec, target);
    if (next.settled) break;
  }
  return next;
};

/** Close enough to the pose to start showing the page. */
export const hasArrived = (state: DockState, target: DockTarget): boolean =>
  state.settled ||
  (distance3(state.position, target.position) < ARRIVED &&
    distance3(state.rotation, target.rotation) < ARRIVED);

// --- R3F hook (thin shell over `step`) -------------------------------------

export interface DockHookPose {
  position: readonly [number, number, number];
  rotation: readonly [number, number, number];
}

/**
 * Mutates the supplied object ref's position/rotation each frame. Once the
 * object arrives in the `docking` phase, invokes `sceneStore.settleDock()`.
 *
 * Reads the scene phase via `sceneStore.getState()` (no render subscription)
 * so the hook does not rerender on phase changes — §5.1 concurrency model.
 *
 * `isActive` routes the dock animation to the single object that owns the
 * active panel; every other object stays at home. The panel is gone from the
 * store soon after it starts closing, so an object that is still on its way
 * keeps flying home after it stops being active.
 */
export const useDockDriver = (
  objectRef: React.RefObject<THREE.Object3D | null>,
  pose: DockHookPose,
  homePose: DockHookPose,
  reducedMotion: boolean,
  isActive: boolean,
): void => {
  const stateRef = useRef<DockState>(
    makeInitialState(homePose.position, homePose.rotation),
  );
  const isAwayRef = useRef(false);

  useFrame((_, delta) => {
    const obj = objectRef.current;
    if (!obj) return;
    if (isActive) isAwayRef.current = true;
    if (!isAwayRef.current) {
      obj.position.set(...homePose.position);
      obj.rotation.set(...homePose.rotation);
      return;
    }

    const phase = sceneStore.getState().phase;
    const goesHome = !isActive || phase === 'closing';
    const target: DockTarget = goesHome ? homePose : pose;
    const next = step(stateRef.current, delta * 1000, target, reducedMotion);
    stateRef.current = next;
    obj.position.set(...next.position);
    obj.rotation.set(...next.rotation);
    if (!isActive && next.settled) isAwayRef.current = false;

    // Only in the `docking` phase, which the dispatch itself ends, so it fires
    // once. `settleDock()` advances docking → docked; we immediately chain
    // into `startOpening` so the `<Html transform>` surface can mount in the
    // `opening` phase. `useDockPhaseTimers` owns the `opening → open` handoff.
    if (isActive && phase === 'docking' && hasArrived(next, target)) {
      sceneStore.getState().settleDock();
      sceneStore.getState().startOpening();
    }
  });
};
