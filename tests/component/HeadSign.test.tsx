import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HeadSign } from '@/ui/controls/HeadSign';
import { SceneControls } from '@/ui/controls/SceneControls';
import { headStore } from '@/store/head-store';
import { prefsStore } from '@/store/prefs-store';
import { sceneStore } from '@/store/scene-store';
import { webcamStreamStore } from '@/store/webcam-stream-store';

const reset = (): void => {
  headStore.setState({ status: 'off', pointer: null, progress: 0 });
  prefsStore.setState({ hasSeenIntro: true, webcamOptIn: false });
  sceneStore.setState({ phase: 'closed', namesShown: false });
  webcamStreamStore.setState({ activeStream: null });
};

beforeEach(reset);
afterEach(() => {
  cleanup();
  reset();
});

describe('<HeadSign>', () => {
  it('says what the head can do on the desk and on a page', () => {
    render(<HeadSign />);
    act(() => headStore.getState().setStatus('tracking'));
    expect(screen.getByRole('status').textContent).toMatch(/hold still to open/i);
    act(() => sceneStore.setState({ phase: 'open' }));
    expect(screen.getByRole('status').textContent).toMatch(/hold to close/i);
  });

  it('says so when the face is lost or tracking fails', () => {
    render(<HeadSign />);
    act(() => headStore.getState().setStatus('looking'));
    expect(screen.getByRole('status').textContent).toMatch(/no face in view/i);
    act(() => headStore.getState().setStatus('failed'));
    expect(screen.getByRole('status').textContent).toMatch(/could not start/i);
  });

  it('switches the camera off', () => {
    const stop = vi.fn();
    webcamStreamStore.setState({
      activeStream: { getTracks: () => [{ stop }] } as unknown as MediaStream,
    });
    prefsStore.setState({ webcamOptIn: true });
    render(<HeadSign />);
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    expect(stop).toHaveBeenCalledOnce();
    expect(prefsStore.getState().webcamOptIn).toBe(false);
  });
});

describe('<SceneControls>', () => {
  it('shows and hides every name', () => {
    render(<SceneControls />);
    fireEvent.click(screen.getByRole('button', { name: 'Show names' }));
    expect(sceneStore.getState().namesShown).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Hide names' }));
    expect(sceneStore.getState().namesShown).toBe(false);
  });

  it('leaves the corner to the intro and to open pages', () => {
    prefsStore.setState({ hasSeenIntro: false });
    render(<SceneControls />);
    expect(screen.queryByTestId('scene-controls')).toBeNull();
    act(() => prefsStore.setState({ hasSeenIntro: true }));
    expect(screen.getByTestId('scene-controls')).toBeTruthy();
    act(() => sceneStore.setState({ phase: 'open' }));
    expect(screen.queryByTestId('scene-controls')).toBeNull();
  });
});
