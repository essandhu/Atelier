'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { WINDOW } from '@/scene/room/layout';
import { presets } from '@/time-of-day/presets';
import type { TimeOfDayState } from '@/time-of-day/types';

// Far enough back to shift against the frame as the camera moves.
const DISTANCE = 1.5;
const SIZE: [number, number] = [7, 4.5];
const LOOKUP = 256;

// Bottom to top, relative to the sky brightness the bake uses.
const SKY: Record<TimeOfDayState, readonly [string, string, string]> = {
  morning: ['#f3dcc8', '#c3d3ec', '#8fb0e0'],
  day: ['#e9eef4', '#c4d9f2', '#86b0e6'],
  evening: ['#ffb765', '#ee9a68', '#8c7196'],
  night: ['#33406c', '#1d2747', '#0c1226'],
};

const gradient = (state: TimeOfDayState): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = LOOKUP;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const [low, middle, high] = SKY[state];
    const fill = ctx.createLinearGradient(0, LOOKUP, 0, 0);
    fill.addColorStop(0.25, low);
    fill.addColorStop(0.5, middle);
    fill.addColorStop(0.95, high);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 4, LOOKUP);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

/** The sky outside. The frame around it is part of the room model. */
export const WindowView = ({
  state,
}: {
  state: TimeOfDayState;
}): React.ReactElement => {
  const texture = useMemo(() => gradient(state), [state]);
  useEffect(() => () => texture.dispose(), [texture]);
  const brightness = presets[state].windowIntensity;
  return (
    <group position={WINDOW.position} rotation={[0, WINDOW.yaw, 0]}>
      <mesh position={[0, 0, -DISTANCE]}>
        <planeGeometry args={SIZE} />
        <meshBasicMaterial
          key={state}
          map={texture}
          color={new THREE.Color().setScalar(brightness)}
        />
      </mesh>
    </group>
  );
};
