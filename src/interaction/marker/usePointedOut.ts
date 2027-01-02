'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  pointedOut,
  useSceneStore,
  type ActivePanel,
} from '@/store/scene-store';
import {
  choose,
  targetId,
  type PageLink,
  type Target,
} from '@/interaction/choose';
import { createPointerHandlers } from '@/interaction/pointer';
import { createFocusHandlers } from '@/interaction/marker/focus-handlers';
import {
  registerMarked,
  type MarkedObject,
} from '@/interaction/marker/registry';

// Settles at the same speed on slow and fast screens.
const HOVER_RATE = 11;

type Described = Omit<MarkedObject, 'object' | 'target'>;

/** The name label, ring and pointer, which every object has. */
const useMarked = (
  target: Target,
  object: React.RefObject<THREE.Object3D | null>,
  described: Described,
) => {
  const id = targetId(target);
  const hover = useRef(0);

  useEffect(() => {
    if (!object.current) return;
    return registerMarked(id, { ...described, target, object: object.current });
  }, [id, target, object, described]);

  const isPointedOut = useSceneStore(
    (s) => s.phase === 'closed' && pointedOut(s) === id,
  );
  useFrame((_, delta) => {
    hover.current = THREE.MathUtils.damp(
      hover.current,
      isPointedOut ? 1 : 0,
      HOVER_RATE,
      delta,
    );
  });

  const handlers = useMemo(() => createPointerHandlers(target), [target]);
  return { id, hover, handlers };
};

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
  const { id, hover, handlers } = useMarked(panel, object, described);
  const control = useMemo(
    () => ({
      ...createFocusHandlers(id),
      role: 'button',
      'aria-haspopup': 'dialog' as const,
      onKeyDown: (event: React.KeyboardEvent<HTMLElement>): void => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        choose(panel);
      },
    }),
    [id, panel],
  );
  return { hover, handlers, control };
};

/** The same for an object that opens a page on another site. `control` is for an `<a>`. */
export const usePointedOutLink = (
  link: PageLink,
  object: React.RefObject<THREE.Object3D | null>,
  described: Described,
) => {
  const { id, hover, handlers } = useMarked(link, object, described);
  const control = useMemo(
    () => ({
      ...createFocusHandlers(id),
      href: link.href,
      target: '_blank',
      rel: 'noopener noreferrer',
    }),
    [id, link],
  );
  return { hover, handlers, control };
};
