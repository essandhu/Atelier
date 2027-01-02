import * as THREE from 'three';
import { presets, type ColorGradePreset } from '@/time-of-day/presets';

/** What the renderer multiplies light by, from an exposure in stops. */
export const exposureFactor = (stops: number): number => 2 ** stops;

const float = (n: number): string => n.toFixed(5);

/**
 * Phones draw straight to the screen, without the effects that follow the
 * picture elsewhere. The film look and the color grade then have to be part of
 * every material. This is the same arithmetic as `ColorGrade`.
 *
 * The renderer only passes materials its exposure. Each time of day has an
 * exposure of its own, so that tells which grade belongs to it.
 */
export const directGrade = (
  grades: readonly { exposure: number; colorGrade: ColorGradePreset }[],
): string => /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
  // Saturation, brightness, contrast.
  vec3 grade = vec3( 0.0 );
${grades
  .map(
    ({ exposure, colorGrade: { saturation, brightness, contrast } }) =>
      `  if ( abs( toneMappingExposure - ${float(exposureFactor(exposure))} ) < 0.001 ) grade = vec3( ${float(saturation)}, ${float(brightness)}, ${float(contrast)} );`,
  )
  .join('\n')}
  color = AgXToneMapping( color );
  float average = ( color.r + color.g + color.b ) / 3.0;
  color = clamp( color + ( average - color ) * ( 1.0 - 1.0 / ( 1.001 - grade.x ) ), 0.0, 1.0 );
  // Brightness and contrast work on the values the screen shows.
  color = pow( color, vec3( 1.0 / 2.2 ) );
  color = ( color + grade.y - 0.5 ) / ( 1.0 - grade.z ) + 0.5;
  return pow( clamp( color, 0.0, 1.0 ), vec3( 2.2 ) );
}`;

const PLACEHOLDER = 'vec3 CustomToneMapping( vec3 color ) { return color; }';

/** The tone mapping code with the phone's look in the slot three.js leaves. */
export const withDirectGrade = (chunk: string): string =>
  chunk.replace(PLACEHOLDER, directGrade(Object.values(presets)));

// Materials read this when they compile, so importing the file is enough.
THREE.ShaderChunk.tonemapping_pars_fragment = withDirectGrade(
  THREE.ShaderChunk.tonemapping_pars_fragment,
);
