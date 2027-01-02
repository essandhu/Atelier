import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { createRef } from 'react';
import * as THREE from 'three';
import { ObjectMarker } from '@/interaction/marker/ObjectMarker';
import { createFocusHandlers } from '@/interaction/marker/focus-handlers';
import { registerMarked } from '@/interaction/marker/registry';
import { prefsStore } from '@/store/prefs-store';
import { sceneStore } from '@/store/scene-store';

const elements = {
  halo: createRef<SVGPathElement>(),
  ring: createRef<SVGPathElement>(),
  fill: createRef<SVGPathElement>(),
  label: createRef<HTMLDivElement>(),
};

const mark = (id: string, name: string): (() => void) =>
  registerMarked(id, {
    name,
    kind: 'Project',
    target: { kind: 'project', id },
    object: new THREE.Group(),
    ring: { size: [1, 1, 1], centre: [0, 0, 0] },
  });

const reset = (): void =>
  sceneStore.setState({
    phase: 'closed',
    activePanel: null,
    hoveredObject: null,
    focusedObject: null,
    headObject: null,
    namesShown: false,
  });

describe('ObjectMarker', () => {
  let unregister: (() => void)[] = [];

  beforeEach(() => {
    reset();
    unregister = [mark('atlas', 'Atlas'), mark('sentinel', 'Sentinel')];
  });

  afterEach(() => {
    cleanup();
    reset();
    unregister.forEach((off) => off());
  });

  const marker = (): HTMLElement => screen.getByTestId('object-marker');

  it('names the object under the pointer', () => {
    render(<ObjectMarker elements={elements} />);
    expect(marker()).toHaveProperty('textContent', '');
    act(() => sceneStore.getState().setHovered('atlas'));
    expect(marker().textContent).toBe('AtlasProject');
  });

  it('follows keyboard focus even when the pointer rests elsewhere', () => {
    render(<ObjectMarker elements={elements} />);
    act(() => {
      sceneStore.getState().setHovered('atlas');
      sceneStore.getState().setFocused('sentinel');
    });
    expect(marker().dataset['object']).toBe('sentinel');
  });

  it('follows the head before anything else', () => {
    render(<ObjectMarker elements={elements} />);
    act(() => {
      sceneStore.getState().setFocused('sentinel');
      sceneStore.getState().setHeadObject('atlas');
    });
    expect(marker().dataset['object']).toBe('atlas');
  });

  it('keeps only the ring while every name is on show', () => {
    render(<ObjectMarker elements={elements} />);
    act(() => {
      sceneStore.getState().setHovered('atlas');
      sceneStore.getState().setNamesShown(true);
    });
    expect(elements.ring.current).not.toBeNull();
    expect(elements.label.current?.hidden).toBe(true);
  });

  it('gets out of the way while something is open', () => {
    render(<ObjectMarker elements={elements} />);
    act(() => {
      sceneStore.getState().setHovered('atlas');
      sceneStore.setState({ phase: 'open' });
    });
    expect(marker().textContent).toBe('');
  });

  it('is hidden from screen readers, which already hear the control', () => {
    render(<ObjectMarker elements={elements} />);
    expect(marker().getAttribute('aria-hidden')).toBe('true');
  });
});

describe('the preview of a project', () => {
  const demo = {
    video: '/projects/atlas/demo',
    card: '/projects/atlas/card',
    src: '/projects/atlas/demo.webp',
    width: 1200,
    height: 960,
    alt: 'A map.',
    caption: 'A map being drawn.',
  };
  let unregister = (): void => {};

  beforeEach(() => {
    vi.useFakeTimers();
    reset();
    unregister = registerMarked('atlas', {
      name: 'Atlas',
      kind: 'Project',
      demo,
      target: { kind: 'project', id: 'atlas' },
      object: new THREE.Group(),
      ring: { size: [1, 1, 1], centre: [0, 0, 0] },
    });
  });

  afterEach(() => {
    cleanup();
    reset();
    unregister();
    prefsStore.setState({ reducedMotion: false });
    vi.useRealTimers();
  });

  const pointAt = (): HTMLElement => {
    render(<ObjectMarker elements={elements} />);
    act(() => sceneStore.getState().setHovered('atlas'));
    return screen.getByTestId('object-preview');
  };

  it('is a still first, and plays once the pointer rests', () => {
    const preview = pointAt();
    expect(preview.querySelector('img')?.getAttribute('src')).toBe(
      '/projects/atlas/card.webp',
    );
    expect(preview.querySelector('video')).toBeNull();
    act(() => vi.advanceTimersByTime(500));
    expect(preview.querySelector('video')).not.toBeNull();
  });

  it('stays a still with reduced motion', () => {
    prefsStore.setState({ reducedMotion: true });
    const preview = pointAt();
    act(() => vi.advanceTimersByTime(500));
    expect(preview.querySelector('video')).toBeNull();
  });

  it('does not play again when a closed book gives the keyboard back', () => {
    render(<ObjectMarker elements={elements} />);
    act(() => sceneStore.getState().setFocused('atlas'));
    expect(screen.queryByTestId('object-preview')).not.toBeNull();
    act(() =>
      sceneStore.setState({
        phase: 'open',
        activePanel: { kind: 'project', id: 'atlas' },
      }),
    );
    act(() => sceneStore.setState({ phase: 'closed', activePanel: null }));
    expect(screen.queryByTestId('object-preview')).toBeNull();
    act(() => sceneStore.getState().setHovered('atlas'));
    expect(screen.queryByTestId('object-preview')).not.toBeNull();
  });

  it('is left out while every name is on show', () => {
    render(<ObjectMarker elements={elements} />);
    act(() => {
      sceneStore.getState().setHovered('atlas');
      sceneStore.getState().setNamesShown(true);
    });
    expect(screen.queryByTestId('object-preview')).toBeNull();
  });
});

describe('createFocusHandlers', () => {
  afterEach(() => {
    cleanup();
    reset();
  });

  it('marks a focused control and clears it again on the way out', () => {
    reset();
    render(<button {...createFocusHandlers('atlas')}>Open</button>);
    const button = screen.getByRole('button');
    button.matches = (selector: string) => selector === ':focus-visible';
    fireEvent.focus(button);
    expect(sceneStore.getState().focusedObject).toBe('atlas');
    fireEvent.blur(button);
    expect(sceneStore.getState().focusedObject).toBeNull();
  });

  it('ignores focus that came from a mouse click', () => {
    reset();
    render(<button {...createFocusHandlers('atlas')}>Open</button>);
    const button = screen.getByRole('button');
    button.matches = () => false;
    fireEvent.focus(button);
    expect(sceneStore.getState().focusedObject).toBeNull();
  });
});
