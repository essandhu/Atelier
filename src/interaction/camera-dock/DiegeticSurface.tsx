'use client';

import type { ReactNode } from 'react';
import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type { PerspectiveCamera } from 'three';
import type { ReadingPose } from '@/interaction/camera-dock/pose';
import { HTML_UNIT_DISTANCE_FACTOR } from '@/interaction/camera-dock/html-scale';
import {
  fitDomSize,
  projectedWidthPx,
} from '@/interaction/camera-dock/surface-size';
import { PanelSurfaceContext } from '@/ui/panels/panel-surface';

export interface DiegeticSurfaceProps {
  pose: ReadingPose;
  /** Width of the physical surface in metres; the DOM is scaled to match. */
  worldWidth: number;
  children: ReactNode;
}

/**
 * Renders a panel body on a 3D object's own surface. The DOM faces local +Z,
 * so callers rotate the parent group when the surface normal is +Y.
 */
export const DiegeticSurface = ({
  pose,
  worldWidth,
  children,
}: DiegeticSurfaceProps): React.ReactElement => {
  const viewportHeight = useThree((s) => s.size.height);
  const fov = useThree((s) => (s.camera as PerspectiveCamera).fov);
  const domSize = fitDomSize(
    pose.domSize,
    projectedWidthPx(worldWidth, pose.position, viewportHeight, fov),
  );
  return (
    <group scale={worldWidth / domSize.w}>
      <Html
        transform
        occlude={false}
        pointerEvents="auto"
        distanceFactor={HTML_UNIT_DISTANCE_FACTOR}
        style={{ width: `${domSize.w}px`, height: `${domSize.h}px` }}
      >
        <PanelSurfaceContext.Provider value="object">
          {children}
        </PanelSurfaceContext.Provider>
      </Html>
    </group>
  );
};
