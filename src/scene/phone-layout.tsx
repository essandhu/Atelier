'use client';

import { createContext, useContext } from 'react';
import { useThree } from '@react-three/fiber';
import { COFFEE_CUP_POSITION } from '@/scene/ambient/positions';
import { GLOBE_POSITION } from '@/scene/globe/positions';
import { STACK_CENTER_X, STACK_Z } from '@/scene/project-books/stack-config';
import { DESK_MAT, DESK_TOP_Y } from '@/scene/room/layout';

/** Views narrower than this, as width over height, are phones held upright. */
export const PHONE_ASPECT = 0.62;

type Vec3 = [number, number, number];

const from = (
  [x, , z]: readonly [number, number, number],
  to: readonly [number, number],
  lift = 0,
): Vec3 => [to[0] - x, lift, to[1] - z];

/**
 * A phone is as wide as the widest row on the desk, so the objects at both
 * ends of it decide how close the camera can come. There they move in towards
 * the open book: the globe and the cup behind it, the books beside it, on the
 * mat.
 */
export const PHONE_MOVES = {
  globe: from(GLOBE_POSITION, [-0.4, 0.02]),
  cup: from(COFFEE_CUP_POSITION, [-0.19, -0.06]),
  books: from(
    [STACK_CENTER_X, 0, STACK_Z],
    [0.335, 0.31],
    DESK_MAT.top - DESK_TOP_Y,
  ),
} satisfies Record<string, Vec3>;

const STAYS: Vec3 = [0, 0, 0];
const Shift = createContext<Vec3>(STAYS);

/** How far the `PhonePlace` around a component has moved it. */
export const usePhoneShift = (): Vec3 => useContext(Shift);

/** Shifts what is inside it to its place on a phone. */
export const PhonePlace = ({
  of: object,
  children,
}: {
  of: keyof typeof PHONE_MOVES;
  children: React.ReactNode;
}): React.ReactElement => {
  const isPhone = useThree((s) => s.size.width / s.size.height < PHONE_ASPECT);
  const shift = isPhone ? PHONE_MOVES[object] : STAYS;
  return (
    <Shift.Provider value={shift}>
      <group position={shift}>{children}</group>
    </Shift.Provider>
  );
};
