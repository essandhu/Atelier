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
import { exposureFactor } from '@/scene/post-processing/direct-grade';
import { effectsParamsFor } from '@/scene/post-processing/effects-tuning';
import type { TimeOfDayState } from '@/time-of-day/types';

export interface EffectsProps {
  state: TimeOfDayState;
  reducedMotion: boolean;
}

/**
 * Phone graphics chips are fast while they draw straight to the screen and slow
 * when a picture has to be stored and read again, which every effect needs. So
 * phones go without bloom and grain, and get the film look from the materials.
 */
const DirectLook = (): null => {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const before = gl.toneMapping;
    gl.toneMapping = THREE.CustomToneMapping;
    return () => {
      gl.toneMapping = before;
    };
  }, [gl]);
  return null;
};

export const Effects = (props: EffectsProps): React.ReactElement => {
  const { exposure } = effectsParamsFor(props.state, props.reducedMotion);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.toneMappingExposure = exposureFactor(exposure);
  }, [gl, exposure]);
  return useIsSmallScreen() ? <DirectLook /> : <ComposedEffects {...props} />;
};

const ComposedEffects = ({
  state,
  reducedMotion,
}: EffectsProps): React.ReactElement => {
  const params = effectsParamsFor(state, reducedMotion);
  const caOffset = useMemo(
    () => new THREE.Vector2(params.caOffset[0], params.caOffset[1]),
    [params.caOffset],
  );
  return (
    <EffectComposer>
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
