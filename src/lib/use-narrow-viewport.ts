'use client';

import { useEffect, useState } from 'react';

/**
 * `matchMedia`-driven hook. SSR-safe (`false` on the server).
 */
export const useMediaQuery = (query: string): boolean => {
  const [matches, setMatches] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia(query);
    setMatches(mql.matches);
    const handler = (ev: MediaQueryListEvent): void => setMatches(ev.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, [query]);

  return matches;
};

export const useIsNarrowViewport = (maxWidth = 480): boolean =>
  useMediaQuery(`(max-width: ${maxWidth}px)`);
