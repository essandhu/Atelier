'use client';

import { createContext, useContext } from 'react';

/**
 * Where a panel body renders:
 * - `dialog`: a modal portal centred on the viewport (the 2D path).
 * - `object`: in place, on a 3D object's own surface.
 *
 * The provider has to sit INSIDE drei's `<Html>`: its children render in a
 * separate React root, so context from the scene does not reach them.
 */
export type PanelSurface = 'dialog' | 'object';

export const PanelSurfaceContext = createContext<PanelSurface>('dialog');

export const usePanelSurface = (): PanelSurface =>
  useContext(PanelSurfaceContext);
