import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import * as THREE from 'three';
import { ObjectMarker } from '@/interaction/marker/ObjectMarker';
import { createFocusHandlers } from '@/interaction/marker/focus-handlers';
import { registerMarked } from '@/interaction/marker/registry';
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
