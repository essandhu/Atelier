'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Dialog as DialogPrimitive,
  VisuallyHidden as VisuallyHiddenPrimitive,
} from 'radix-ui';
import { XIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { sceneStore, useSceneStore } from '@/store/scene-store';
import { usePrefsStore } from '@/store/prefs-store';
import { durations, easings } from '@/ui/motion/tokens';
import { PAPER, paperVars } from '@/ui/panels/paper';
import { Button } from '@/ui/primitives/button';
import { useIsNarrowViewport } from '@/lib/use-narrow-viewport';
import { ObjectPanelFrame } from '@/ui/panels/ObjectPanelFrame';
import { scrollWithKey } from '@/ui/panels/scrolling';
import { usePanelSurface } from '@/ui/panels/panel-surface';

export interface PanelFrameProps {
  children: ReactNode;
  titleId: string;
  ariaLabel: string;
  onClose: () => void;
  /** Widest a dialog gets. Ignored on objects, which set their own size. */
  maxWidth?: string;
  /**
   * For a body with pages of its own. The frame then has a fixed height and
   * does not scroll; the body marks what does with `data-page-scroll`.
   */
  pages?: {
    /** Where the head turns to close the panel from the current page. */
    closeSide: 'left' | 'right' | undefined;
  };
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 50,
  backgroundColor: 'transparent',
  pointerEvents: 'none',
};

const contentWrapperStyleFor = (narrow: boolean): React.CSSProperties => ({
  position: 'fixed',
  inset: 0,
  zIndex: 51,
  display: 'flex',
  alignItems: narrow ? 'stretch' : 'center',
  justifyContent: 'center',
  padding: narrow ? 0 : '2rem',
  pointerEvents: 'none',
});

const stopScrollPropagation = (e: React.WheelEvent) => {
  e.stopPropagation();
};

/**
 * Panel chrome. Renders as a viewport dialog by default, or in place when the
 * body is mounted on a 3D object (see `DiegeticSurface`).
 */
export const PanelFrame = (props: PanelFrameProps): React.ReactElement =>
  usePanelSurface() === 'object' ? (
    <ObjectPanelFrame {...props} />
  ) : (
    <DialogPanelFrame {...props} />
  );

const DialogPanelFrame = ({
  children,
  titleId,
  ariaLabel,
  onClose,
  maxWidth = '42rem',
  pages,
}: PanelFrameProps): React.ReactElement => {
  const phase = useSceneStore((s) => s.phase);
  const isOpen = phase === 'opening' || phase === 'open';
  const narrow = useIsNarrowViewport();
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);

  // Drive store phase transitions on a timer tied to the entry/exit durations.
  // Decoupling from Framer Motion's onAnimationComplete avoids races with
  // Radix's portal teardown when `open` flips false.
  useEffect(() => {
    if (phase === 'opening') {
      const id = window.setTimeout(() => {
        if (sceneStore.getState().phase === 'opening') {
          sceneStore.getState().markOpened();
        }
      }, durations.panel);
      return () => window.clearTimeout(id);
    }
    if (phase === 'closing') {
      const id = window.setTimeout(() => {
        if (sceneStore.getState().phase === 'closing') {
          sceneStore.getState().markClosed();
        }
      }, durations.med);
      return () => window.clearTimeout(id);
    }
  }, [phase]);

  return (
    <DialogPrimitive.Root
      open={isOpen}
      modal
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay style={overlayStyle} />
        <div style={contentWrapperStyleFor(narrow)}>
          <DialogPrimitive.Content
            className="panel-dialog"
            data-testid="panel-frame"
            data-head-scroll={pages ? undefined : true}
            data-reduced-motion={reducedMotion ? 'true' : 'false'}
            // The heading is only on the first of several pages.
            {...(pages
              ? { 'aria-label': ariaLabel, 'aria-labelledby': undefined }
              : { 'aria-labelledby': titleId })}
            aria-describedby={undefined}
            onPointerDownOutside={onClose}
            onKeyDown={(event) => {
              const el =
                pages &&
                event.currentTarget.querySelector<HTMLElement>(
                  '[data-page-scroll]',
                );
              if (el) scrollWithKey(event, el);
            }}
            style={{
              pointerEvents: 'auto',
              width: '100%',
              maxWidth: narrow ? '100%' : maxWidth,
              borderRadius: narrow ? 0 : '0.375rem',
              boxShadow: narrow ? 'none' : '0 12px 48px rgba(0,0,0,0.45)',
              scrollbarWidth: 'thin',
              maxHeight: narrow ? '100dvh' : pages ? '88vh' : '70vh',
              ...(pages && { height: narrow ? '100dvh' : 'min(46rem, 88vh)' }),
              overflowY: pages ? 'hidden' : 'auto',
              padding: 0,
              backgroundColor: 'transparent',
              border: 0,
              outline: 0,
            }}
          >
            {/*
              Radix requires a DialogTitle for a11y; the panel content below
              already renders its own visible heading with id={titleId}, and
              aria-labelledby on DialogContent routes the accessible name
              there. The visually-hidden title exists only to satisfy Radix
              and must NOT share an id with the visible heading (duplicate
              ids are a serious-impact axe violation — see P9-06 contract
              test).
            */}
            <VisuallyHiddenPrimitive.Root asChild>
              <DialogPrimitive.Title>{ariaLabel}</DialogPrimitive.Title>
            </VisuallyHiddenPrimitive.Root>
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{
                duration: durations.panel / 1000,
                ease: easings.uiIn,
              }}
              onWheel={stopScrollPropagation}
              style={{
                ...paperVars,
                pointerEvents: 'auto',
                width: '100%',
                padding: pages ? 0 : narrow ? '1.25rem' : '2rem',
                height: pages ? '100%' : undefined,
                backgroundColor: PAPER,
                color: 'var(--color-ink)',
                position: 'relative',
                minHeight: narrow && !pages ? '100dvh' : undefined,
              }}
            >
              <div
                style={{
                  // Stays in reach however far down the page is.
                  position: pages ? 'absolute' : 'sticky',
                  top: pages && !narrow ? '0.5rem' : '0.75rem',
                  right: pages ? '0.75rem' : undefined,
                  height: 0,
                  zIndex: 1,
                  display: 'flex',
                  justifyContent: 'flex-end',
                }}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Close panel"
                  data-head-target="close"
                  data-head-side={pages ? pages.closeSide : 'right'}
                  onClick={onClose}
                  style={{
                    backgroundColor: PAPER,
                    // Big enough for a thumb.
                    ...(narrow && { width: '2.75rem', height: '2.75rem' }),
                  }}
                >
                  <XIcon />
                </Button>
              </div>
              {children}
            </motion.div>
          </DialogPrimitive.Content>
        </div>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
