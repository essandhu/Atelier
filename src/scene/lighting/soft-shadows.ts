import * as THREE from 'three';
import { isPhone } from '@/scene/small-screen';

const READS = 16;
/** A phone's pixels are so small that the coarser grain does not show. */
const PHONE_READS = 8;

/**
 * three.js reads a shadow map at 17 fixed points. Low sun stretches the map's
 * pixels across the desk, and the fixed pattern shows them as a staircase
 * along every long shadow. This spreads its reads over a disc instead and turns
 * it by a different angle at each screen pixel, which dissolves the steps into
 * a grain too fine to see.
 */
const softDisc = (reads: number): string => /* glsl */ `
  vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
  float turn = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
  vec2 spoke = vec2( cos( turn ), sin( turn ) );
  shadow = 0.0;
  for ( int i = 0; i < ${reads}; i ++ ) {
    float reach = sqrt( ( float( i ) + 0.5 ) / ${reads}.0 ) * shadowRadius;
    shadow += texture2DCompare( shadowMap, shadowCoord.xy + spoke * reach * texelSize, shadowCoord.z );
    // The golden angle spreads the reads evenly however many there are.
    spoke = mat2( -0.73736888, 0.67549029, -0.67549029, -0.73736888 ) * spoke;
  }
  shadow /= ${reads}.0;
`;

const PCF_BRANCH =
  /(#if defined\( SHADOWMAP_TYPE_PCF \))[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))/;

/** The shadow code with its fixed pattern swapped for the soft disc. */
export const withSoftDisc = (chunk: string, reads = READS): string =>
  chunk.replace(PCF_BRANCH, `$1\n${softDisc(reads)}\n$2`);

// Materials read this when they compile, so importing the file is enough.
THREE.ShaderChunk.shadowmap_pars_fragment = withSoftDisc(
  THREE.ShaderChunk.shadowmap_pars_fragment,
  isPhone() ? PHONE_READS : READS,
);
