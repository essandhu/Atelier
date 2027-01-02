'use client';

import { useEffect, useState } from 'react';
import { TAB_ORDER } from '@/interaction/tab-order';
import { usePrefsStore } from '@/store/prefs-store';
import { sceneStore, useSceneStore } from '@/store/scene-store';
import { WebcamToggle } from '@/ui/controls/WebcamToggle';

/** Small controls in the corner of the desk view, once the intro has closed. */
export const SceneControls = (): React.ReactElement | null => {
  const hasSeenIntro = usePrefsStore((s) => s.hasSeenIntro);
  const isDeskView = useSceneStore((s) => s.phase === 'closed');
  const namesShown = useSceneStore((s) => s.namesShown);
  // What the visitor chose last time is only known in the browser.
  const [isHydrated, setIsHydrated] = useState(false);
  useEffect(() => setIsHydrated(true), []);
  if (!isHydrated || !hasSeenIntro || !isDeskView) return null;
  return (
    <div className="scene-controls" data-testid="scene-controls">
      <WebcamToggle tabIndex={TAB_ORDER.cornerHeadControl} />
      <button
        type="button"
        className="scene-control"
        data-testid="names-toggle"
        data-on={namesShown}
        tabIndex={TAB_ORDER.cornerShowNames}
        onClick={() => sceneStore.getState().setNamesShown(!namesShown)}
      >
        <span aria-hidden="true" className="scene-control-light" />
        {namesShown ? 'Hide names' : 'Show names'}
      </button>
    </div>
  );
};
