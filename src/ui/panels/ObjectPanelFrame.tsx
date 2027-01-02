'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDownIcon, XIcon } from 'lucide-react';
import type { PanelFrameProps } from '@/ui/panels/PanelFrame';
import { Button } from '@/ui/primitives/button';

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

const PAPER = '#ecdfc8';

// Dark ink on paper. Panel bodies read these variables, so the same content
// stays legible on the dark dialog and on a cream page.
const paperVars = {
  '--panel-ink-rgb': '31 21 16',
  '--color-ink': '#1f1510',
  '--accent': '#8a4a17',
  '--panel-title-font': 'var(--font-title)',
} as React.CSSProperties;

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
      if (event.target !== el) return null;
      return el.scrollTop + (event.shiftKey ? -page : page);
    default:
      return null;
  }
};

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
}: PanelFrameProps): React.ReactElement => {
  const ref = useRef<HTMLDivElement>(null);

  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  const updateScrollCue = (): void => {
    const el = ref.current;
    if (!el) return;
    setHasMoreBelow(el.scrollHeight - el.clientHeight - el.scrollTop > 8);
  };

  // What fits changes with the window, and the text grows or shrinks when its
  // font arrives, so both are watched.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateScrollCue);
    observer.observe(el);
    for (const child of Array.from(el.children)) observer.observe(child);
    return () => observer.disconnect();
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const el = ref.current;
    if (el && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const top = scrollTargetFor(event, el);
      if (top !== null) {
        event.preventDefault();
        el.scrollTop = top;
        return;
      }
    }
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
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      // Focusable, so arrow keys and Page Down scroll it.
      tabIndex={0}
      data-testid="object-panel-frame"
      data-head-scroll
      data-title-id={titleId}
      onKeyDown={onKeyDown}
      onScroll={updateScrollCue}
      onWheel={(e) => e.stopPropagation()}
      style={{
        ...paperVars,
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        touchAction: 'pan-y',
        scrollbarWidth: 'thin',
        scrollbarColor: 'rgb(var(--panel-ink-rgb) / 0.5) transparent',
        padding: '1.5rem 1.75rem',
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
          position: 'sticky',
          top: 0,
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
          onClick={onClose}
          style={{ backgroundColor: PAPER }}
        >
          <XIcon />
        </Button>
      </div>
      {children}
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
    </div>
  );
};
