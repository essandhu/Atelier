'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  sceneStore,
  useSceneStore,
  type ActivePanel,
} from '@/store/scene-store';
import { createPointerHandlers } from '@/interaction/pointer';
import { createFocusHandlers } from '@/interaction/marker/focus-handlers';
import {
  registerMarked,
  type MarkedObject,
} from '@/interaction/marker/registry';

// Settles at the same speed on slow and fast screens.
const HOVER_RATE = 11;

type Described = Omit<MarkedObject, 'object' | 'panel'>;

/**
 * Everything an object that opens a panel needs to be found: a name label and
 * ring, mouse and touch, and a keyboard control. `hover` runs from 0 to 1 as
 * the object is pointed out, however that is done.
 *
 * `panel` and `described` must keep their identity between renders.
 */
export const usePointedOut = (
  panel: Exclude<ActivePanel, { kind: 'project' }>,
  object: React.RefObject<THREE.Object3D | null>,
  described: Described,
) => {
  const id = panel.kind;
  const hover = useRef(0);

  useEffect(() => {
    if (!object.current) return;
    return registerMarked(id, { ...described, panel, object: object.current });
  }, [id, panel, object, described]);

  const isPointedOut = useSceneStore(
    (s) =>
      s.phase === 'closed' && (s.focusedObject ?? s.hoveredObject) === id,
  );
  useFrame((_, delta) => {
    hover.current = THREE.MathUtils.damp(
      hover.current,
      isPointedOut ? 1 : 0,
      HOVER_RATE,
      delta,
    );
  });

  const handlers = useMemo(() => createPointerHandlers(panel), [panel]);
  const control = useMemo(
    () => ({
      ...createFocusHandlers(id),
      role: 'button',
      'aria-haspopup': 'dialog' as const,
      onKeyDown: (event: React.KeyboardEvent<HTMLElement>): void => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        sceneStore.getState().open(panel);
      },
    }),
    [id, panel],
  );
  return { hover, handlers, control };
};
