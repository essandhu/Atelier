'use client';

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useIsSmallScreen } from '@/scene/small-screen';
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

/** With `every` at 2, shadows that move are drawn in every second frame. */
export const createShadowClock = (every = 1): ShadowClock => {
  let busyFor = BUSY_SECONDS;
  let sinceLast = 0;
  let skipped = every;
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
      skipped += 1;
      if (skipped < every) return false;
      skipped = 0;
      sinceLast = 0;
      return true;
    },
  };
};

/**
 * Draws the shadows again only while something moves. They cost as much as
 * the picture itself, and a desk that nobody touches casts the same ones in
 * every frame. On a phone they would slow down the very movement they follow,
 * so there they are drawn half as often.
 */
export const ShadowRefresh = (): null => {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const isSmall = useIsSmallScreen();
  const clock = useMemo(() => createShadowClock(isSmall ? 2 : 1), [isSmall]);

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
