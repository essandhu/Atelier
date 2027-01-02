'use client';

import { useEffect, useRef } from 'react';
import { useHeadStore, headStore, type HeadStatus } from '@/store/head-store';
import { usePrefsStore } from '@/store/prefs-store';
import { useSceneStore } from '@/store/scene-store';
import { disableWebcam } from '@/store/webcam-stream-store';
import { track } from '@/telemetry/events';

type Place = 'intro' | 'desk' | 'page' | 'book';

const HINTS: Record<Place, string> = {
  intro: 'Turn left and hold to begin.',
  desk: 'Move your head to choose. Hold still to open.',
  page: 'Lower your head to read on, raise it to go back. Turn right and hold to close.',
  book: 'Turn right and hold for the next page, left to go back. Turning past the first or last page closes the book.',
};

const wordsFor = (
  status: HeadStatus,
  place: Place,
): { title: string; hint: string } => {
  switch (status) {
    case 'looking':
      return {
        title: 'Paused: no face in view',
        hint: 'Sit in front of your camera to carry on.',
      };
    case 'settling':
      return {
        title: 'Finding your position',
        hint: 'Sit comfortably and look at the screen.',
      };
    case 'tracking':
      return { title: 'Head control is on', hint: HINTS[place] };
    case 'failed':
      return {
        title: 'Head control could not start',
        hint: 'Mouse, touch and keyboard all work.',
      };
    default:
      return { title: 'Starting head control', hint: 'This takes a moment.' };
  }
};

/**
 * Says that the camera is on, what the head can do now, and how to stop. The
 * dot shows where the head points, compared to looking straight ahead.
 */
export const HeadSign = (): React.ReactElement => {
  const status = useHeadStore((s) => s.status);
  const hasSeenIntro = usePrefsStore((s) => s.hasSeenIntro);
  const isPageOpen = useSceneStore((s) => s.phase !== 'closed');
  const dot = useRef<HTMLSpanElement>(null);

  useEffect(
    () =>
      headStore.subscribe(({ pointer }) => {
        if (!dot.current) return;
        const x = pointer ? Math.max(-1, Math.min(1, pointer.x)) : 0;
        const y = pointer ? Math.max(-1, Math.min(1, pointer.y)) : 0;
        dot.current.style.transform = `translate(${x * 14}px, ${-y * 10}px)`;
      }),
    [],
  );

  const turnsPages = useHeadStore((s) => s.turnsPages);
  const open = turnsPages ? 'book' : 'page';
  const place = isPageOpen ? open : hasSeenIntro ? 'desk' : 'intro';
  const { title, hint } = wordsFor(status, place);
  return (
    <div
      className="head-sign"
      data-testid="head-sign"
      data-status={status}
      data-place={place}
    >
      <span aria-hidden="true" className="head-sign-gauge">
        <span ref={dot} className="head-sign-dot" />
      </span>
      <div role="status" className="head-sign-words">
        <strong>{title}</strong>
        <span>{hint}</span>
      </div>
      <button
        type="button"
        className="scene-control"
        data-testid="head-sign-off"
        onClick={() => {
          disableWebcam();
          track({ name: 'webcam.disabled' });
        }}
      >
        Turn off
      </button>
    </div>
  );
};
