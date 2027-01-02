import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { useReturnFocus } from '@/interaction/return-focus';
import { sceneStore, type ActivePanel } from '@/store/scene-store';

const Opener = ({ panel }: { panel: ActivePanel }): React.ReactElement => {
  const ref = useRef<HTMLButtonElement>(null);
  useReturnFocus(panel, ref);
  return <button ref={ref}>opener</button>;
};

// One act() means React draws only the last state, as on a slow device.
const openAndClose = (panel: ActivePanel): void =>
  act(() => {
    const scene = sceneStore.getState();
    scene.open(panel);
    scene.close();
    scene.markClosed();
  });

describe('useReturnFocus', () => {
  afterEach(cleanup);

  it('focuses the opener even when no phase in between was drawn', () => {
    render(<Opener panel={{ kind: 'project', id: 'atelier' }} />);
    openAndClose({ kind: 'project', id: 'atelier' });
    expect(document.activeElement).toBe(screen.getByText('opener'));
  });

  it('leaves focus alone when another panel closes', () => {
    render(<Opener panel={{ kind: 'project', id: 'atelier' }} />);
    openAndClose({ kind: 'project', id: 'sentinel' });
    openAndClose({ kind: 'globe' });
    expect(document.activeElement).toBe(document.body);
  });

  it('works every time, not only the first', () => {
    render(<Opener panel={{ kind: 'globe' }} />);
    openAndClose({ kind: 'globe' });
    (document.activeElement as HTMLElement).blur();
    openAndClose({ kind: 'globe' });
    expect(document.activeElement).toBe(screen.getByText('opener'));
  });
});
