'use client';

import { useEffect, useRef } from 'react';
import { XIcon } from 'lucide-react';
import type { PanelFrameProps } from '@/ui/panels/PanelFrame';
import { Button } from '@/ui/primitives/button';

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Dark ink on paper. Panel bodies read these variables, so the same content
// stays legible on the dark dialog and on a cream page.
const paperVars = {
  '--panel-ink-rgb': '31 21 16',
  '--color-ink': '#1f1510',
  '--accent': '#8a4a17',
} as React.CSSProperties;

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

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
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
      tabIndex={-1}
      data-testid="object-panel-frame"
      data-title-id={titleId}
      onKeyDown={onKeyDown}
      onWheel={(e) => e.stopPropagation()}
      style={{
        ...paperVars,
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        padding: '1.5rem 1.75rem',
        backgroundColor: '#f2ead8',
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
          display: 'flex',
          justifyContent: 'flex-end',
        }}
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close panel"
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </div>
      {children}
    </div>
  );
};
