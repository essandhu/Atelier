'use client';

import { Prop } from '@/scene/Prop';
import { PLANT_POSITION } from '@/scene/ambient/positions';

/** The white oleander on its stand between the window and the pinboard. */
export const Plant = (): React.ReactElement => (
  <group position={PLANT_POSITION}>
    <Prop name="plant" />
  </group>
);
