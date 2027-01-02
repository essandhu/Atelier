'use client';

import { useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import type { ReadingPose } from '@/interaction/camera-dock/pose';
import {
  readingPose,
  type DockableKind,
} from '@/interaction/camera-dock/poses';
import { usePhoneShift } from '@/scene/phone-layout';

/** The reading pose for the current window, in the object's parent's space. */
export const useReadingPose = (kind: DockableKind): ReadingPose => {
  const aspect = useThree((s) => s.size.width / Math.max(s.size.height, 1));
  const shift = usePhoneShift();
  return useMemo(() => {
    const pose = readingPose(kind, aspect);
    const [x, y, z] = pose.position;
    return {
      ...pose,
      position: [x - shift[0], y - shift[1], z - shift[2]],
    };
  }, [kind, aspect, shift]);
};
