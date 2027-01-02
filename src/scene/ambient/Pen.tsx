'use client';

import { Prop } from '@/scene/Prop';
import { PEN_POSITION, PEN_YAW } from '@/scene/ambient/positions';

/** A fountain pen left open on the desk mat. */
export const Pen = (): React.ReactElement => (
  <group position={PEN_POSITION} rotation={[0, PEN_YAW, 0]}>
    <Prop name="pen" />
  </group>
);
