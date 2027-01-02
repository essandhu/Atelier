'use client';

import { useMemo, useRef } from 'react';
import { PerspectiveCamera } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  HOME_CAMERA_POSITION,
  HOME_CAMERA_TARGET,
} from '@/interaction/camera-dock/poses';
import { sceneStore } from '@/store/scene-store';
import { PHONE_ASPECT } from '@/scene/phone-layout';
import { parallaxStore } from '@/store/parallax-store';

interface CameraProps {
  parallaxOffset?: THREE.Vector3;
}

type Vec3 = [number, number, number];

export interface Framing {
  position: Vec3;
  lookAt: Vec3;
  fov: number;
}

// The reading poses in `camera-dock/poses.ts` are placed for this view.
const LANDSCAPE: Framing = {
  position: HOME_CAMERA_POSITION,
  lookAt: HOME_CAMERA_TARGET,
  fov: 35,
};
// Narrow windows and tablets held upright. Stepping back keeps the globe, the
// lamp and the book stack in view; with the landscape view only the hero book
// fits.
const PORTRAIT: Framing = {
  position: [0, 1.75, 3.2],
  lookAt: [0, 1.03, 0],
  fov: 50,
};
const PORTRAIT_ASPECT = 0.46;
// A phone held upright looks down on the desk, which then fills the screen
// from the picture on the wall to the front edge. `phone-layout.tsx` moves the
// objects at both ends closer together. The browser's own bars make the screen
// shorter; there the camera comes lower and nearer, or everything would shrink.
const TALL_PHONE: Framing = {
  position: [0.07, 2.72, 2.08],
  lookAt: [0.07, 0.79, -0.27],
  fov: 54,
};
const TALL_PHONE_ASPECT = 0.46;
const SHORT_PHONE: Framing = {
  position: [0.01, 2.05, 1.96],
  lookAt: [0.01, 0.79, -0.05],
  fov: 54,
};
const SHORT_PHONE_ASPECT = 0.59;

const between = (from: Framing, to: Framing, share: number): Framing => {
  const t = THREE.MathUtils.clamp(share, 0, 1);
  const mix = (a: number, b: number): number => THREE.MathUtils.lerp(a, b, t);
  const mix3 = (a: Vec3, b: Vec3): Vec3 => [
    mix(a[0], b[0]),
    mix(a[1], b[1]),
    mix(a[2], b[2]),
  ];
  return {
    position: mix3(from.position, to.position),
    lookAt: mix3(from.lookAt, to.lookAt),
    fov: mix(from.fov, to.fov),
  };
};

/**
 * Square and wider views are all alike; narrower ones ease to portrait. Phones
 * have a view and a layout of their own.
 */
export const framingFor = (aspect: number): Framing =>
  aspect < PHONE_ASPECT
    ? between(
        TALL_PHONE,
        SHORT_PHONE,
        (aspect - TALL_PHONE_ASPECT) / (SHORT_PHONE_ASPECT - TALL_PHONE_ASPECT),
      )
    : between(LANDSCAPE, PORTRAIT, (1 - aspect) / (1 - PORTRAIT_ASPECT));

// Follows the head at the same speed on slow and fast screens.
const OFFSET_RATE = 12;
// A page held up to read is close to the camera, so the smallest step would
// move it a long way.
const READING_SHARE = 0.08;

export const Camera = ({ parallaxOffset }: CameraProps): React.ReactElement => {
  const aspect = useThree((s) => s.size.width / Math.max(s.size.height, 1));
  const {
    position: basePosition,
    lookAt,
    fov,
  } = useMemo(() => framingFor(aspect), [aspect]);
  // Prop wins when supplied (test-drive / legacy); otherwise store feeds the
  // per-frame useFrame loop. Mutually exclusive by construction.
  const staticPosition: Vec3 | undefined = parallaxOffset
    ? [
        basePosition[0] + parallaxOffset.x,
        basePosition[1] + parallaxOffset.y,
        basePosition[2] + parallaxOffset.z,
      ]
    : undefined;

  const cameraRef = useRef<THREE.PerspectiveCamera>(null);
  const appliedOffset = useRef({ x: 0, y: 0, z: 0 });

  useFrame((_, delta) => {
    if (parallaxOffset) return; // prop mode — no live subscription
    const cam = cameraRef.current;
    if (!cam) return;
    const target = parallaxStore.getState().offset;
    const share = sceneStore.getState().phase === 'closed' ? 1 : READING_SHARE;
    for (const axis of ['x', 'y', 'z'] as const) {
      appliedOffset.current[axis] = THREE.MathUtils.damp(
        appliedOffset.current[axis],
        target[axis] * share,
        OFFSET_RATE,
        delta,
      );
    }
    cam.position.set(
      basePosition[0] + appliedOffset.current.x,
      basePosition[1] + appliedOffset.current.y,
      basePosition[2] + appliedOffset.current.z,
    );
    cam.lookAt(...lookAt);
  });

  return (
    <PerspectiveCamera
      ref={cameraRef}
      makeDefault
      position={staticPosition ?? basePosition}
      fov={fov}
      near={0.1}
      far={50}
      onUpdate={(cam) => cam.lookAt(...lookAt)}
    />
  );
};
