'use client';

import { useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';
import { choose } from '@/interaction/choose';
import { useSceneStore } from '@/store/scene-store';
import { listMarked, onMarkedChange } from '@/interaction/marker/registry';
import { placeTags } from '@/interaction/marker/name-layout';
import { projectBox } from '@/interaction/marker/project-box';

export type NameElements = React.RefObject<HTMLDivElement | null>;

/**
 * Every object's name at once, for screens without a pointer to hover with.
 * A name can be tapped to open its object. Screen readers and keyboards
 * already have a control for each object, so they skip these.
 */
export const ObjectNames = ({
  container,
}: {
  container: NameElements;
}): React.ReactElement | null => {
  const isShown = useSceneStore((s) => s.namesShown && s.phase === 'closed');
  const objects = useSyncExternalStore(onMarkedChange, listMarked, listMarked);
  if (!isShown) return null;
  return (
    <div
      ref={container}
      aria-hidden="true"
      className="object-names"
      data-testid="object-names"
    >
      <svg width="100%" height="100%">
        {objects.map(([id]) => (
          <line key={id} />
        ))}
      </svg>
      {objects.map(([id, { name, target }]) => (
        <button
          key={id}
          type="button"
          tabIndex={-1}
          className="object-name"
          data-object={id}
          onClick={() => choose(target)}
        >
          {name}
        </button>
      ))}
    </div>
  );
};

/** Lives inside the canvas and keeps the names on their objects. */
export const ObjectNamesTracker = ({
  container,
}: {
  container: NameElements;
}): null => {
  const last = useRef('');
  useFrame(({ camera, size }) => {
    const el = container.current;
    if (!el) {
      last.current = '';
      return;
    }
    const tags = Array.from(el.querySelectorAll<HTMLElement>('.object-name'));
    const points = listMarked().map(([, { object, ring }]) => {
      const box = projectBox(object, ring, camera, size.width, size.height);
      const middle = (axis: 0 | 1): number => {
        const all = box.map((p) => p[axis]);
        return (Math.min(...all) + Math.max(...all)) / 2;
      };
      return { x: middle(0), y: middle(1) };
    });
    if (tags.length !== points.length) return;
    const key = points.map((p) => `${p.x.toFixed()},${p.y.toFixed()}`).join(' ');
    if (key === last.current) return;
    last.current = key;
    const sized = tags.map((tag, i) => ({
      ...points[i]!,
      width: tag.offsetWidth,
      height: tag.offsetHeight,
    }));
    const spots = placeTags(sized, size.width, size.height);
    const lines = el.querySelectorAll('line');
    spots.forEach(([x, y], i) => {
      tags[i]!.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      const line = lines[i];
      if (!line) return;
      // A tag that had to move keeps a thread to its object.
      line.setAttribute('x1', `${points[i]!.x}`);
      line.setAttribute('y1', `${points[i]!.y}`);
      line.setAttribute('x2', `${x + sized[i]!.width / 2}`);
      line.setAttribute('y2', `${y + sized[i]!.height / 2}`);
    });
  });
  return null;
};
