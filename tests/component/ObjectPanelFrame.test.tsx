import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PanelFrame } from '@/ui/panels/PanelFrame';
import { PanelSurfaceContext } from '@/ui/panels/panel-surface';

afterEach(cleanup);

const renderOnObject = (onClose = vi.fn()) => {
  const view = render(
    <PanelSurfaceContext.Provider value="object">
      <PanelFrame titleId="t" ariaLabel="Sentinel" onClose={onClose}>
        <h2 id="t">Sentinel</h2>
        <a href="https://example.com">Repo</a>
      </PanelFrame>
    </PanelSurfaceContext.Provider>,
  );
  return { ...view, onClose };
};

describe('<PanelFrame> on a 3D object', () => {
  it('renders in place instead of in a viewport portal', () => {
    const { container } = renderOnObject();
    const dialog = screen.getByRole('dialog', { name: 'Sentinel' });
    expect(container.contains(dialog)).toBe(true);
    expect(screen.queryByTestId('panel-frame')).toBeNull();
  });

  it('takes focus on mount and closes from its button', () => {
    const { onClose } = renderOnObject();
    expect(document.activeElement).toBe(screen.getByRole('dialog'));
    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('keeps Tab inside the panel', () => {
    renderOnObject();
    const close = screen.getByRole('button', { name: /close/i });
    const link = screen.getByRole('link', { name: 'Repo' });
    link.focus();
    fireEvent.keyDown(link, { key: 'Tab' });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(link);
  });

  it('scrolls with the keyboard, and leaves Space to a focused button', () => {
    renderOnObject();
    const dialog = screen.getByRole('dialog');
    Object.defineProperty(dialog, 'clientHeight', { value: 400 });
    Object.defineProperty(dialog, 'scrollHeight', { value: 1000 });
    fireEvent.keyDown(dialog, { key: 'PageDown' });
    expect(dialog.scrollTop).toBe(340);
    fireEvent.keyDown(dialog, { key: 'Home' });
    expect(dialog.scrollTop).toBe(0);
    const close = screen.getByRole('button', { name: /close/i });
    fireEvent.keyDown(close, { key: ' ' });
    expect(dialog.scrollTop).toBe(0);
  });
});
