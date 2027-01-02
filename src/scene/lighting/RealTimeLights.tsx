'use client';

import { presets } from '@/time-of-day/presets';
import type { TimeOfDayState } from '@/time-of-day/types';
import { LAMP_BULB_POSITION } from '@/scene/Lamp';
import { useLightmap } from '@/scene/lighting/Lightmaps';

// Warm tungsten. The lamp is its own light source, so its colour must not
// follow the window: at night the window is near-black (#1a1e2a) and tinting
// the lamp with it blacks out the whole scene.
export const LAMP_LIGHT_COLOR = '#ffb36b';

interface RealTimeLightsProps {
  state: TimeOfDayState;
}

const AMBIENT_BASE_INTENSITY = 0.05;
// Pre-Phase-10 fallback: when the baked lightmap is absent the scene is
// otherwise near-black (ambient 0.05 + one point light). Bumped ambient +
// a hemisphere light restore enough fill for composition reference capture.
// Self-disables the moment real bakes land in /public/scene/lightmaps.
const AMBIENT_FALLBACK_INTENSITY = 0.7;
const HEMI_FALLBACK_INTENSITY = 0.5;

export const RealTimeLights = ({
  state,
}: RealTimeLightsProps): React.ReactElement => {
  const preset = presets[state];
  const lightmap = useLightmap();
  const fallback = lightmap === null;
  return (
    <>
      <ambientLight
        color={preset.ambientTint}
        intensity={fallback ? AMBIENT_FALLBACK_INTENSITY : AMBIENT_BASE_INTENSITY}
      />
      {fallback && (
        <hemisphereLight
          args={[
            preset.windowColor,
            preset.ambientTint,
            HEMI_FALLBACK_INTENSITY,
          ]}
        />
      )}
      <pointLight
        position={LAMP_BULB_POSITION}
        color={LAMP_LIGHT_COLOR}
        intensity={preset.lampIntensity}
        distance={6}
        decay={2}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
      />
    </>
  );
};
