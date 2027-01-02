'use client';

import { useState } from 'react';
import { usePrefsStore, prefsStore } from '@/store/prefs-store';
import { webcamStreamStore, disableWebcam } from '@/store/webcam-stream-store';
import { useIsNarrowViewport } from '@/lib/use-narrow-viewport';
import { TAB_ORDER } from '@/interaction/tab-order';
import {
  gateErrorCopy,
  requestWebcam,
  type GateError,
} from '@/interaction/webcam/gate';
import { track } from '@/telemetry/events';

export interface WebcamToggleProps {
  /** Test hook: when true, skip the viewport-hidden branch. */
  forceShow?: boolean;
  tabIndex?: number;
}

const TOOLTIP_OFF =
  'Look around and choose things by moving your head. Your camera picture stays on this device and is never recorded.';
const TOOLTIP_ON = 'Switch your camera off.';

export const WebcamToggle = ({
  forceShow = false,
  tabIndex = TAB_ORDER.webcamToggle,
}: WebcamToggleProps): React.ReactElement | null => {
  const narrow = useIsNarrowViewport();
  const webcamOptIn = usePrefsStore((s) => s.webcamOptIn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<GateError | null>(null);

  if (!forceShow && narrow) return null;

  const handleClick = async (): Promise<void> => {
    if (webcamOptIn) {
      disableWebcam();
      track({ name: 'webcam.disabled' });
      setError(null);
      return;
    }
    setBusy(true);
    setError(null);
    const result = await requestWebcam();
    if ('error' in result) {
      setError(result.error);
      setBusy(false);
      return;
    }
    webcamStreamStore.getState().setActiveStream(result.stream);
    prefsStore.getState().setWebcamOptIn(true);
    // Intent-tracked inside gate as webcam.opted_in; runtime-enabled event
    // fires here when the stream is actually live and routed to the tracker.
    track({ name: 'webcam.enabled' });
    setBusy(false);
  };

  const label = webcamOptIn
    ? 'Disable head control'
    : 'Enable head control';
  const tooltip = webcamOptIn ? TOOLTIP_ON : TOOLTIP_OFF;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
      <button
        type="button"
        role="button"
        aria-pressed={webcamOptIn}
        aria-busy={busy}
        disabled={busy}
        tabIndex={tabIndex}
        title={tooltip}
        onClick={() => {
          void handleClick();
        }}
        data-testid="webcam-toggle"
        className="scene-control"
      >
        <span
          aria-hidden
          className="scene-control-light"
        />
        {label}
      </button>
      {error && (
        <p
          role="status"
          data-testid="webcam-toggle-error"
          style={{
            margin: 0,
            fontSize: '0.78rem',
            lineHeight: 1.4,
            opacity: 0.82,
          }}
        >
          {gateErrorCopy(error)}
        </p>
      )}
    </div>
  );
};
