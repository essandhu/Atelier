'use client';

import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { prefsStore } from '@/store/prefs-store';
import { ambientAmplitudeFor } from '@/scene/ambient/damping';

const SWAY_RAD = 0.09;
const SWAY_SPEED = 0.8;
const ACROSS = new THREE.Vector3(0, 0, 1);

/** Lets the end of the bookmark ribbon stir, as if there were a draught. */
export const useRibbonSway = (root: THREE.Object3D): void => {
  const bones = useMemo(
    () =>
      [1, 2]
        .map((i) => root.getObjectByName(`b_ribbon${i}`))
        .filter((bone) => bone !== undefined)
        .map((bone) => ({ bone, rest: bone.quaternion.clone() })),
    [root],
  );
  const turn = useMemo(() => new THREE.Quaternion(), []);

  useFrame(() => {
    const t = performance.now() * 0.001 * SWAY_SPEED;
    const amplitude = ambientAmplitudeFor(
      prefsStore.getState().reducedMotion,
      SWAY_RAD,
    );
    for (const [i, { bone, rest }] of bones.entries()) {
      turn.setFromAxisAngle(ACROSS, Math.sin(t - i * 0.9) * amplitude);
      bone.quaternion.copy(rest).multiply(turn);
    }
  });
};
