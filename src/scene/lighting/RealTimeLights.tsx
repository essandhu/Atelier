'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { ShadowRefresh } from '@/scene/lighting/ShadowRefresh';
import { useIsSmallScreen } from '@/scene/small-screen';
import { useLightmap } from '@/scene/lighting/Lightmaps';
import {
  DESK_TOP_Y,
  LAMP_BULB,
  LAMP_COLOR,
  lightSetup,
  sunDirection,
} from '@/scene/room/layout';
import { presets } from '@/time-of-day/presets';
import type { TimeOfDayState } from '@/time-of-day/types';
import '@/scene/lighting/soft-shadows';

interface RealTimeLightsProps {
  state: TimeOfDayState;
}

const SUN_DISTANCE = 5;
// Where the sun's shadow camera looks: the middle of the desk.
const SUN_TARGET = new THREE.Vector3(0, DESK_TOP_Y, 0);
const LAMP_TILT = (14 * Math.PI) / 180;
const LAMP_HALF_ANGLE = (62.5 * Math.PI) / 180;
// Light that passes through the shade instead of out of its open bottom.
const SHADE_GLOW = 0.05;

// Used only while the baked light is loading, or if it fails to load.
const AMBIENT_FALLBACK_INTENSITY = 0.7;
const HEMI_FALLBACK_INTENSITY = 0.5;

/**
 * The two lights that cast sharp shadows: sun and lamp. Everything softer is
 * baked, or comes from the surroundings image. They stay live so an object
 * that is picked up takes its shadow with it.
 */
export const RealTimeLights = ({
  state,
}: RealTimeLightsProps): React.ReactElement => {
  const preset = presets[state];
  const setup = lightSetup(state);
  const fallback = useLightmap() === null;
  const isSmall = useIsSmallScreen();
  // Half as many pixels each way; the softness is counted in pixels too, so it
  // halves with them and looks the same.
  const shadowScale = isSmall ? 0.5 : 1;

  const sunPosition = useMemo(
    () =>
      SUN_TARGET.clone().addScaledVector(
        new THREE.Vector3(...sunDirection(state)),
        -SUN_DISTANCE,
      ),
    [state],
  );
  const sunTarget = useMemo(() => {
    const target = new THREE.Object3D();
    target.position.copy(SUN_TARGET);
    return target;
  }, []);
  const lampTarget = useMemo(() => {
    const target = new THREE.Object3D();
    target.position.set(
      LAMP_BULB[0],
      LAMP_BULB[1] - Math.cos(LAMP_TILT),
      LAMP_BULB[2] + Math.sin(LAMP_TILT),
    );
    return target;
  }, []);
  const lampIntensity = preset.lampIntensity;

  return (
    <>
      <ShadowRefresh />
      {fallback && (
        <>
          <ambientLight
            color={preset.ambientTint}
            intensity={AMBIENT_FALLBACK_INTENSITY}
          />
          <hemisphereLight
            args={[
              preset.windowColor,
              preset.ambientTint,
              HEMI_FALLBACK_INTENSITY,
            ]}
          />
        </>
      )}
      <primitive object={sunTarget} />
      <directionalLight
        // A light keeps the shadow map it starts with.
        key={`sun-${shadowScale}`}
        position={sunPosition}
        target={sunTarget}
        color={setup.sun}
        intensity={setup.sunEnergy}
        castShadow
        // Wide enough for the bookcase too. The wall shades it from the sun, and
        // anything outside this view would be lit as if the wall were not there.
        shadow-mapSize-width={2800 * shadowScale}
        shadow-mapSize-height={2048 * shadowScale}
        shadow-camera-left={-3.3}
        shadow-camera-right={1.9}
        shadow-camera-top={1.9}
        shadow-camera-bottom={-1.9}
        shadow-camera-near={0.5}
        shadow-camera-far={9}
        shadow-bias={-0.0004}
        shadow-normalBias={0.008}
        shadow-radius={5 * shadowScale}
      />
      <primitive object={lampTarget} />
      <spotLight
        key={`lamp-${shadowScale}`}
        position={[LAMP_BULB[0], LAMP_BULB[1] - 0.015, LAMP_BULB[2]]}
        target={lampTarget}
        color={LAMP_COLOR}
        intensity={lampIntensity}
        angle={LAMP_HALF_ANGLE}
        penumbra={0.6}
        decay={2}
        castShadow
        shadow-mapSize-width={1024 * shadowScale}
        shadow-mapSize-height={1024 * shadowScale}
        // Starts below the shade, so the shade does not shadow its own light.
        shadow-camera-near={0.15}
        shadow-camera-far={4}
        shadow-bias={-0.0006}
        shadow-normalBias={0.01}
        shadow-radius={7 * shadowScale}
      />
      <pointLight
        position={LAMP_BULB}
        color={LAMP_COLOR}
        intensity={lampIntensity * SHADE_GLOW}
        decay={2}
      />
    </>
  );
};
