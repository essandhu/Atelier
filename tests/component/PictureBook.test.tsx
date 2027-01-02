import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { twitchChatLabProject as project } from '@/content/projects/twitch-chat-lab';
import { headStore } from '@/store/head-store';
import { prefsStore } from '@/store/prefs-store';
import { PanelSurfaceContext } from '@/ui/panels/panel-surface';
import { ProjectPanel } from '@/ui/panels/ProjectPanel';

afterEach(() => {
  cleanup();
  prefsStore.setState({ reducedMotion: false });
});

/** On the book in the scene, where two pages lie side by side. */
const openOnBook = () => {
  const onClose = vi.fn();
  render(
    <PanelSurfaceContext.Provider value="object">
      <ProjectPanel project={project} onClose={onClose} />
    </PanelSurfaceContext.Provider>,
  );
  return { onClose, dialog: screen.getByRole('dialog') };
};
const current = () =>
  within(screen.getByRole('navigation', { name: 'Pages' }))
    .getAllByRole('button')
    .find((b) => b.getAttribute('aria-current'))?.textContent;
const side = (name: 'left' | 'right') =>
  [...document.querySelectorAll<HTMLElement>('[data-head-side]')]
    .filter((el) => el.dataset.headSide === name)
    .map((el) => el.dataset.headTarget);

describe('a project with pictures', () => {
  it('opens on the demo, what the project is, and its links', () => {
    const { dialog } = openOnBook();
    expect(screen.getByTestId('demo-video')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: project.title })).toBeVisible();
    expect(screen.getByText(project.summary)).toBeVisible();
    for (const { label, href } of project.links) {
      expect(screen.getByRole('link', { name: label })).toHaveAttribute(
        'href',
        href,
      );
    }
    expect(dialog).toHaveAccessibleName(`${project.title} details`);
  });

  it('turns with the arrow keys, and stops at both ends', () => {
    const { dialog, onClose } = openOnBook();
    fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
    expect(current()).toBe('See it');
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect(current()).toBe('How it works');
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect(current()).toBe('Details');
    expect(screen.getByRole('status')).toHaveTextContent('Page 3 of 3');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps every part of the text on one of its pages', () => {
    prefsStore.setState({ reducedMotion: true });
    openOnBook();
    fireEvent.click(screen.getByRole('button', { name: 'How it works' }));
    expect(screen.getByText(project.approach)).toBeVisible();
    for (const picture of project.pictures!.how) {
      expect(screen.getByRole('img', { name: picture.alt })).toBeVisible();
      expect(screen.getByText(picture.caption!)).toBeVisible();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    for (const text of [project.problem, project.outcome, project.role]) {
      expect(screen.getByText(text)).toBeVisible();
    }
  });

  it('turns a leaf over the pages, hidden from assistive technology', () => {
    const { dialog } = openOnBook();
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    const leaf = document.querySelector('.picture-book-leaf')!;
    expect(leaf.parentElement).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByTestId('demo-video')).toBeNull();
    fireEvent.animationEnd(leaf);
    expect(document.querySelector('.picture-book-leaf')).toBeNull();
  });

  it('turns at once for visitors who prefer less motion', () => {
    prefsStore.setState({ reducedMotion: true });
    const { dialog } = openOnBook();
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect(current()).toBe('How it works');
    expect(document.querySelector('.picture-book-leaf')).toBeNull();
  });

  it('turns with a sideways swipe, but not with a scroll', () => {
    openOnBook();
    const page = screen.getByRole('group', { name: 'See it' });
    const swipe = (x: number, y: number) => {
      fireEvent.touchStart(page, { touches: [{ clientX: 300, clientY: 300 }] });
      fireEvent.touchEnd(page, {
        changedTouches: [{ clientX: 300 + x, clientY: 300 + y }],
      });
    };
    swipe(-60, -200);
    expect(current()).toBe('See it');
    swipe(-120, 10);
    expect(current()).toBe('How it works');
  });

  it('lets the head turn pages, and close the book past either end', () => {
    const { dialog } = openOnBook();
    expect(headStore.getState().turnsPages).toBe(true);
    expect([side('left'), side('right')]).toEqual([['close'], ['next']]);
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect([side('left'), side('right')]).toEqual([['previous'], ['next']]);
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect([side('left'), side('right')]).toEqual([['previous'], ['close']]);
    cleanup();
    expect(headStore.getState().turnsPages).toBe(false);
  });

  it('plays by itself, can be paused, and waits with less motion', () => {
    const play = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockResolvedValue();
    openOnBook();
    expect(play).toHaveBeenCalled();
    fireEvent.play(screen.getByTestId('demo-video'));
    expect(
      screen.getByRole('button', { name: 'Pause the demo' }),
    ).toBeVisible();
    cleanup();
    play.mockClear();
    prefsStore.setState({ reducedMotion: true });
    openOnBook();
    expect(play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Play the demo' }));
    expect(play).toHaveBeenCalled();
    play.mockRestore();
  });
});
