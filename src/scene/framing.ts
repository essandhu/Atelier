import * as THREE from 'three';
import { PHONE_ASPECT } from '@/scene/phone-layout';

type Vec3 = [number, number, number];

/** Where the camera rests, and what it looks at. It never looks sideways. */
export interface Framing {
  position: Vec3;
  lookAt: Vec3;
  fov: number;
}

export const LANDSCAPE: Framing = {
  position: [0, 1.46, 1.98],
  lookAt: [0, 0.92, 0],
  fov: 35,
};
// Narrow windows and tablets held upright. Stepping back keeps the globe, the
// lamp and the book stack in view; with the landscape view only the hero book
// fits.
const PORTRAIT: Framing = {
  position: [0, 1.75, 3.2],
  lookAt: [0, 1.03, 0],
  fov: 50,
};
const PORTRAIT_ASPECT = 0.46;
// A phone held upright looks down on the desk, which then fills the screen
// from the picture on the wall to the front edge. `phone-layout.tsx` moves the
// objects at both ends closer together. The browser's own bars make the screen
// shorter; there the camera comes lower and nearer, or everything would shrink.
const TALL_PHONE: Framing = {
  position: [0.07, 2.72, 2.08],
  lookAt: [0.07, 0.79, -0.27],
  fov: 54,
};
const TALL_PHONE_ASPECT = 0.46;
const SHORT_PHONE: Framing = {
  position: [0.01, 2.05, 1.96],
  lookAt: [0.01, 0.79, -0.05],
  fov: 54,
};
const SHORT_PHONE_ASPECT = 0.59;

const between = (from: Framing, to: Framing, share: number): Framing => {
  const t = THREE.MathUtils.clamp(share, 0, 1);
  const mix = (a: number, b: number): number => THREE.MathUtils.lerp(a, b, t);
  const mix3 = (a: Vec3, b: Vec3): Vec3 => [
    mix(a[0], b[0]),
    mix(a[1], b[1]),
    mix(a[2], b[2]),
  ];
  return {
    position: mix3(from.position, to.position),
    lookAt: mix3(from.lookAt, to.lookAt),
    fov: mix(from.fov, to.fov),
  };
};

/**
 * Square and wider views are all alike; narrower ones ease to portrait. Phones
 * have a view and a layout of their own.
 */
export const framingFor = (aspect: number): Framing =>
  aspect < PHONE_ASPECT
    ? between(
        TALL_PHONE,
        SHORT_PHONE,
        (aspect - TALL_PHONE_ASPECT) / (SHORT_PHONE_ASPECT - TALL_PHONE_ASPECT),
      )
    : between(LANDSCAPE, PORTRAIT, (1 - aspect) / (1 - PORTRAIT_ASPECT));
