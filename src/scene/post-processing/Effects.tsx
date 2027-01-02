'use client';

import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Noise,
  ToneMapping,
} from '@react-three/postprocessing';
import { BlendFunction, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { useIsSmallScreen } from '@/scene/small-screen';
import { ColorGrade } from '@/scene/post-processing/ColorGrade';
import { effectsParamsFor } from '@/scene/post-processing/effects-tuning';
import type { TimeOfDayState } from '@/time-of-day/types';

export interface EffectsProps {
  state: TimeOfDayState;
  reducedMotion: boolean;
}

export const Effects = ({
  state,
  reducedMotion,
}: EffectsProps): React.ReactElement => {
  const params = effectsParamsFor(state, reducedMotion);
  const caOffset = useMemo(
    () => new THREE.Vector2(params.caOffset[0], params.caOffset[1]),
    [params.caOffset],
  );
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMappingExposure = 2 ** params.exposure;
  }, [gl, params.exposure]);
  // Smooth edges cost the most of all on a phone, whose pixels are tiny.
  const samples = useIsSmallScreen() ? 4 : 8;
  return (
    <EffectComposer multisampling={samples}>
      <Bloom
        intensity={params.bloomStrength}
        luminanceThreshold={params.luminanceThreshold}
        luminanceSmoothing={reducedMotion ? 0.1 : 0.3}
        mipmapBlur
      />
      <ChromaticAberration
        offset={caOffset}
        radialModulation={false}
        modulationOffset={0}
        blendFunction={BlendFunction.NORMAL}
      />
      <ToneMapping mode={ToneMappingMode.AGX} />
      <Noise
        opacity={params.noiseOpacity}
        blendFunction={BlendFunction.OVERLAY}
        premultiply
      />
      <ColorGrade params={params.colorGrade} />
    </EffectComposer>
  );
};
