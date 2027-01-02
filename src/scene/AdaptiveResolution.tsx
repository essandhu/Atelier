'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  createResolutionGovernor,
  type Resolution,
} from '@/scene/adaptive-resolution';
import { sceneStore } from '@/store/scene-store';

interface AdaptiveResolutionProps {
  onChange: (resolution: Resolution) => void;
}

/**
 * Lowers the canvas resolution when the machine cannot keep up. A change of
 * resolution costs a few frames itself, so it never comes while an object is
 * on its way.
 */
export const AdaptiveResolution = ({
  onChange,
}: AdaptiveResolutionProps): null => {
  const governor = useRef<ReturnType<typeof createResolutionGovernor>>(null);
  useFrame((_, delta) => {
    const { phase } = sceneStore.getState();
    if (phase !== 'closed' && phase !== 'open') return;
    governor.current ??= createResolutionGovernor(window.devicePixelRatio);
    const next = governor.current(delta * 1000);
    if (next !== null) onChange(next);
  });
  return null;
};
