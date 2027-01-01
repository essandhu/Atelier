'use client';

import { useEffect, useState } from 'react';
import { panelIdOf, sceneStore, type ActivePanel } from '@/store/scene-store';

/**
 * Gives keyboard focus back to an object when its panel has closed. Radix's own
 * restoration loses the opener, because drei's `<Html>` puts it elsewhere in
 * the page.
 *
 * It listens to the store itself. On a slow device React can skip drawing the
 * short phases in between, and a component that waits to see them would leave
 * the visitor without focus.
 */
export const useReturnFocus = (
  panel: ActivePanel,
  anchor: React.RefObject<HTMLElement | null>,
): void => {
  const panelId = panelIdOf(panel);
  const [closings, setClosings] = useState(0);

  useEffect(
    () =>
      sceneStore.subscribe((state, previous) => {
        if (state.activePanel || !previous.activePanel) return;
        if (panelIdOf(previous.activePanel) !== panelId) return;
        setClosings((count) => count + 1);
      }),
    [panelId],
  );

  useEffect(() => {
    if (closings > 0) anchor.current?.focus();
  }, [closings, anchor]);
};
