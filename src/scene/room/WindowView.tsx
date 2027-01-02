'use client';

import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { ModelBoundary } from '@/asset/ModelBoundary';
import { WINDOW } from '@/scene/room/layout';
import { presets } from '@/time-of-day/presets';
import type { TimeOfDayState } from '@/time-of-day/types';

// Far enough back to shift against the frame as the camera moves.
const DISTANCE = 1.5;
const SIZE: [number, number] = [7, 4.5];
// The horizon is 57.5 % of the way down the picture. From an upstairs desk it
// belongs near eye level, but the camera looks down and would only see streets,
// so it hangs lower.
const HORIZON_OFFSET = 0.075 * SIZE[1];
const HORIZON_HEIGHT = 1.02;
// Moves the nearest tree aside, to open the view over the roofs.
const SIDEWAYS = 0.32;

// Shown until the picture arrives, and if it does not.
const SKY: Record<TimeOfDayState, string> = {
  morning: '#c3d3ec',
  day: '#c4d9f2',
  evening: '#ee9a68',
  night: '#1d2747',
};

const viewUrl = (state: TimeOfDayState): string => `/scene/view/${state}.webp`;

const asPicture = (texture: THREE.Texture): void => {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
};

const Picture = ({ state }: { state: TimeOfDayState }): React.ReactElement => {
  const map = useTexture(viewUrl(state), asPicture);
  return <Backdrop key={state} state={state} map={map} />;
};

const Backdrop = ({
  state,
  map,
}: {
  state: TimeOfDayState;
  map?: THREE.Texture;
}): React.ReactElement => {
  // Relative to the sky brightness the bake uses.
  const colour = new THREE.Color(map ? '#ffffff' : SKY[state]);
  colour.multiplyScalar(presets[state].windowIntensity);
  return (
    <mesh>
      <planeGeometry args={SIZE} />
      <meshBasicMaterial map={map ?? null} color={colour} />
    </mesh>
  );
};

/** What lies outside. The frame around it is part of the room model. */
export const WindowView = ({
  state,
}: {
  state: TimeOfDayState;
}): React.ReactElement => (
  <group position={WINDOW.position} rotation={[0, WINDOW.yaw, 0]}>
    <group
      position={[
        SIDEWAYS,
        HORIZON_HEIGHT + HORIZON_OFFSET - WINDOW.position[1],
        -DISTANCE,
      ]}
    >
      <ModelBoundary fallback={<Backdrop state={state} />}>
        <Picture state={state} />
      </ModelBoundary>
    </group>
  </group>
);
