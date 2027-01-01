'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  createResolutionGovernor,
  type Resolution,
} from '@/scene/adaptive-resolution';

interface AdaptiveResolutionProps {
  onChange: (resolution: Resolution) => void;
}

/** Lowers the canvas resolution when the machine cannot keep up. */
export const AdaptiveResolution = ({
  onChange,
}: AdaptiveResolutionProps): null => {
  const governor = useRef<ReturnType<typeof createResolutionGovernor>>(null);
  useFrame((_, delta) => {
    governor.current ??= createResolutionGovernor(window.devicePixelRatio);
    const next = governor.current(delta * 1000);
    if (next !== null) onChange(next);
  });
  return null;
};
