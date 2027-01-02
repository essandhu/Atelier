'use client';

import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useDiegeticPresentation } from '@/interaction/camera-dock/presentation';
import { useIsNarrowViewport } from '@/lib/use-narrow-viewport';
import { isDockableKind, useSceneStore } from '@/store/scene-store';

/**
 * On a phone an open panel covers the whole scene. Nothing is drawn behind it,
 * which leaves the phone free to scroll the text smoothly.
 */
export const RestBehindPanel = (): null => {
  const setFrameloop = useThree((s) => s.setFrameloop);
  const isNarrow = useIsNarrowViewport();
  const presentation = useDiegeticPresentation();
  const isOpen = useSceneStore(
    (s) =>
      s.phase === 'open' &&
      s.activePanel !== null &&
      (presentation === 'panel' || !isDockableKind(s.activePanel)),
  );
  const isCovered = isNarrow && isOpen;

  useEffect(() => {
    if (!isCovered) return;
    setFrameloop('demand');
    return () => setFrameloop('always');
  }, [isCovered, setFrameloop]);
  return null;
};
