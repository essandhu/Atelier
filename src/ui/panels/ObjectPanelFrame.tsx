'use client';

import { useEffect, useRef } from 'react';
import { ChevronDownIcon, XIcon } from 'lucide-react';
import type { PanelFrameProps } from '@/ui/panels/PanelFrame';
import { PAPER, paperVars } from '@/ui/panels/paper';
import { scrollWithKey, useMoreBelow } from '@/ui/panels/scrolling';
import { Button } from '@/ui/primitives/button';

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Panel chrome for content that sits on a 3D object. Radix's Dialog always
 * portals to the viewport, so this variant supplies the dialog semantics
 * itself: role, name, initial focus and a Tab loop. Escape is handled by the
 * global keyboard handler, and the object that owns the panel restores focus.
 */
export const ObjectPanelFrame = ({
  children,
  titleId,
  ariaLabel,
  onClose,
  pages,
}: PanelFrameProps): React.ReactElement => {
  const ref = useRef<HTMLDivElement>(null);

  const { hasMoreBelow, update } = useMoreBelow(ref);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const el = pages
      ? ref.current?.querySelector<HTMLElement>('[data-page-scroll]')
      : ref.current;
    if (el && scrollWithKey(event, el)) return;
    if (event.key !== 'Tab' || !ref.current) return;
    const items = Array.from(
      ref.current.querySelectorAll<HTMLElement>(FOCUSABLE),
    );
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === ref.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      ref={ref}
      className={pages && 'picture-book-on-object'}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      // Focusable, so arrow keys and Page Down scroll it.
      tabIndex={0}
      data-testid="object-panel-frame"
      data-head-scroll={pages ? undefined : true}
      data-title-id={titleId}
      onKeyDown={onKeyDown}
      onScroll={update}
      onWheel={(e) => e.stopPropagation()}
      // The scene counts a click that lands on no object as one to close.
      onClick={(e) => e.stopPropagation()}
      style={{
        ...paperVars,
        position: 'relative',
        width: '100%',
        height: '100%',
        // A leaf that turns rises past the edge of the page.
        overflowY: pages ? 'visible' : 'auto',
        overscrollBehavior: 'contain',
        touchAction: 'pan-y',
        scrollbarWidth: 'thin',
        scrollbarColor: 'rgb(var(--panel-ink-rgb) / 0.5) transparent',
        padding: pages ? 0 : '1.5rem 1.75rem',
        backgroundColor: PAPER,
        // Lets the page fade into the object around it, without a hard edge.
        boxShadow: `0 0 14px 4px ${PAPER}`,
        color: 'var(--color-ink)',
        outline: 'none',
        textAlign: 'left',
      }}
    >
      <div
        style={{
          position: pages ? 'absolute' : 'sticky',
          top: pages ? '0.5rem' : 0,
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
          style={{ backgroundColor: PAPER }}
        >
          <XIcon />
        </Button>
      </div>
      {children}
      {pages ? null : (
        <div
          aria-hidden
          data-testid="scroll-cue"
          style={{
            position: 'sticky',
            bottom: '-1.5rem',
            height: '3.5rem',
            margin: '-3.5rem -1.75rem 0',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            paddingBottom: '0.25rem',
            background: `linear-gradient(transparent, ${PAPER} 75%)`,
            pointerEvents: 'none',
            visibility: hasMoreBelow ? 'visible' : 'hidden',
          }}
        >
          <ChevronDownIcon size={20} />
        </div>
      )}
    </div>
  );
};
