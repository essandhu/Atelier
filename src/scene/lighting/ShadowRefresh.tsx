'use client';

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { sceneStore } from '@/store/scene-store';

/** Longer than any object takes to lift, open, close or settle. */
const BUSY_SECONDS = 2.5;
/** Catches what nothing announces, such as a model that finishes loading. */
const IDLE_INTERVAL_SECONDS = 0.5;

export interface ShadowClock {
  /** Something is about to move. */
  wake: () => void;
  /** Moves time on by one frame and says whether to draw the shadows in it. */
  isDue: (delta: number, isMoving: boolean) => boolean;
}

export const createShadowClock = (): ShadowClock => {
  let busyFor = BUSY_SECONDS;
  let sinceLast = 0;
  return {
    wake: () => {
      busyFor = BUSY_SECONDS;
    },
    isDue: (delta, isMoving) => {
      busyFor -= delta;
      sinceLast += delta;
      if (!isMoving && busyFor <= 0 && sinceLast < IDLE_INTERVAL_SECONDS) {
        return false;
      }
      sinceLast = 0;
      return true;
    },
  };
};

/**
 * Draws the shadows again only while something moves. They cost as much as
 * the picture itself, and a desk that nobody touches casts the same ones in
 * every frame.
 */
export const ShadowRefresh = (): null => {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const clock = useMemo(createShadowClock, []);

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    return () => {
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl]);

  // Turning a phone moves objects on the desk.
  useEffect(() => clock.wake(), [clock, size]);
  useEffect(() => sceneStore.subscribe(clock.wake), [clock]);

  useFrame((_, delta) => {
    const { phase } = sceneStore.getState();
    const isMoving = phase === 'opening' || phase === 'closing';
    if (clock.isDue(delta, isMoving)) gl.shadowMap.needsUpdate = true;
  });
  return null;
};
