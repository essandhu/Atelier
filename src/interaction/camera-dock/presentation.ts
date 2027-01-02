'use client';

// §5.5 "Dual-path rendering" — resolves whether a dockable panel should
// render diegetically (Html transform on the object's named surface) or via
// the 2D PanelFrame.
//
// Resolution order (explicit modes beat auto triggers):
//   1. presentationMode === 'diegetic' → 'diegetic' (user override, even
//      with reducedMotion / narrow viewport)
//   2. presentationMode === 'panel'    → 'panel'
//   3. reducedMotion                  → 'panel'
//   4. narrow viewport (≤480px)       → 'panel'
//   5. cramped viewport               → 'panel' (portrait crops a docked
//      object at the sides; a short window leaves only a few lines of text)
//   6. else                           → 'diegetic'
//
// This hook is the single source of truth consumed by every dockable
// component + Scene.tsx's ActivePanelRenderer, so the two paths stay in
// lockstep — there is no branch where both mount at once.

import { usePrefsStore } from '@/store/prefs-store';
import { useIsNarrowViewport, useMediaQuery } from '@/lib/use-narrow-viewport';

export const CRAMPED_VIEWPORT_QUERY =
  '(max-aspect-ratio: 1/1), (max-height: 560px)';

export type Presentation = 'diegetic' | 'panel';

export const useDiegeticPresentation = (): Presentation => {
  const mode = usePrefsStore((s) => s.presentationMode);
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  const narrow = useIsNarrowViewport();
  const cramped = useMediaQuery(CRAMPED_VIEWPORT_QUERY);

  if (mode === 'diegetic') return 'diegetic';
  if (mode === 'panel') return 'panel';
  if (reducedMotion) return 'panel';
  if (narrow || cramped) return 'panel';
  return 'diegetic';
};
