'use client';

import { useMemo, useRef } from 'react';
import { PerspectiveCamera } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sceneStore } from '@/store/scene-store';
import { framingFor } from '@/scene/framing';
import { parallaxStore } from '@/store/parallax-store';

interface CameraProps {
  parallaxOffset?: THREE.Vector3;
}

type Vec3 = [number, number, number];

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
