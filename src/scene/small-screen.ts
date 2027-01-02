'use client';

import { useThree } from '@react-three/fiber';

/** A phone, whichever way it is held. */
const SMALL_PX = 560;

/** True on phones, which have less to draw with and less room to show it. */
export const useIsSmallScreen = (): boolean =>
  useThree((s) => Math.min(s.size.width, s.size.height) <= SMALL_PX);

/** The same, for code that runs once, before there is a scene. */
export const isPhone = (): boolean =>
  typeof window !== 'undefined' &&
  Math.min(window.screen.width, window.screen.height) <= SMALL_PX;
