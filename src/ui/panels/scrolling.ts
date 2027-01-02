'use client';

import { useEffect, useState, type RefObject } from 'react';

const LINE_PX = 48;

// The surface's transform changes every frame while the camera moves, which
// can cancel the browser's own animated key scrolling, so keys set the
// position directly. Returns null for keys that do not scroll.
const scrollTargetFor = (
  event: React.KeyboardEvent,
  el: HTMLElement,
): number | null => {
  const page = el.clientHeight * 0.85;
  switch (event.key) {
    case 'ArrowDown':
      return el.scrollTop + LINE_PX;
    case 'ArrowUp':
      return el.scrollTop - LINE_PX;
    case 'PageDown':
      return el.scrollTop + page;
    case 'PageUp':
      return el.scrollTop - page;
    case 'Home':
      return 0;
    case 'End':
      return el.scrollHeight;
    case ' ':
      // Space activates a focused button or link; only the page itself scrolls.
      if ((event.target as Element).closest('a, button')) return null;
      return el.scrollTop + (event.shiftKey ? -page : page);
    default:
      return null;
  }
};

/** Scrolls `el` for the usual keys. Returns whether the key was one of them. */
export const scrollWithKey = (
  event: React.KeyboardEvent,
  el: HTMLElement,
): boolean => {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  const top = scrollTargetFor(event, el);
  if (top === null) return false;
  event.preventDefault();
  el.scrollTop = top;
  return true;
};

/**
 * Whether there is more to read below. What fits changes with the window, and
 * text grows or shrinks when its font arrives, so sizes are watched. `content`
 * is anything that changes when other elements take the place of the watched.
 */
export const useMoreBelow = (
  ref: RefObject<HTMLElement | null>,
  content?: unknown,
): { hasMoreBelow: boolean; update: () => void } => {
  const [hasMoreBelow, setHasMoreBelow] = useState(false);
  const update = (): void => {
    const el = ref.current;
    if (!el) return;
    setHasMoreBelow(el.scrollHeight - el.clientHeight - el.scrollTop > 8);
  };

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    for (const child of Array.from(el.children)) observer.observe(child);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content]);

  return { hasMoreBelow, update };
};
