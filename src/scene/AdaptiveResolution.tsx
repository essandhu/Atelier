'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import {
  createResolutionGovernor,
  isSoftwareRenderer,
  SOFTWARE_RESOLUTION,
  type Resolution,
} from '@/scene/adaptive-resolution';
import { sceneStore } from '@/store/scene-store';

interface AdaptiveResolutionProps {
  onChange: (resolution: Resolution) => void;
}

/** The graphics card's name, which some browsers hide behind a general one. */
export const rendererName = (gl: THREE.WebGLRenderer): string => {
  const context = gl.getContext();
  const info = context.getExtension('WEBGL_debug_renderer_info');
  return String(
    context.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER),
  );
};

/**
 * Lowers the canvas resolution when the machine cannot keep up. A change of
 * resolution costs a few frames itself, so it never comes while an object is
 * on its way.
 */
export const AdaptiveResolution = ({
  onChange,
}: AdaptiveResolutionProps): null => {
  const governor = useRef<((frameMs: number) => Resolution | null) | null>(
    null,
  );
  useFrame(({ gl }, delta) => {
    if (!governor.current) {
      const isSoftware = isSoftwareRenderer(rendererName(gl));
      governor.current = isSoftware
        ? () => null
        : createResolutionGovernor(window.devicePixelRatio);
      if (isSoftware) onChange(SOFTWARE_RESOLUTION);
      return;
    }
    const { phase } = sceneStore.getState();
    if (phase !== 'closed' && phase !== 'open') return;
    const next = governor.current(delta * 1000);
    if (next !== null) onChange(next);
  });
  return null;
};
