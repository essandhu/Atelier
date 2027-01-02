'use client';

import { Prop } from '@/scene/Prop';
import { Steam } from '@/scene/ambient/Steam';
import { COFFEE_CUP_POSITION } from '@/scene/ambient/positions';

// The handle points to the visitor's right, a little forward.
const YAW = -0.45;
const COFFEE_Y = 0.056;

/** A stoneware cup of hot coffee on its saucer. */
export const CoffeeCup = (): React.ReactElement => (
  <group position={COFFEE_CUP_POSITION}>
    <group rotation={[0, YAW, 0]}>
      <Prop name="cup" />
    </group>
    <group position={[0, COFFEE_Y, 0]}>
      <Steam />
    </group>
  </group>
);
