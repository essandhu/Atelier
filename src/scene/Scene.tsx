'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { AdaptiveResolution } from '@/scene/AdaptiveResolution';
import {
  FULL_RESOLUTION,
  type Resolution,
} from '@/scene/adaptive-resolution';
import { Camera } from '@/scene/Camera';
import { Lamp } from '@/scene/Lamp';
import { SpeedSign } from '@/scene/SpeedSign';
import { RestBehindPanel } from '@/scene/RestBehindPanel';
import { PhonePlace } from '@/scene/phone-layout';
import { Room } from '@/scene/room/Room';
import { WindowView } from '@/scene/room/WindowView';
import { ContactShadow } from '@/scene/lighting/ContactShadow';
import {
  COFFEE_CUP_POSITION,
  PEN_POSITION,
  PEN_YAW,
} from '@/scene/ambient/positions';
import { DESK_MAT } from '@/scene/room/layout';
import { GLOBE_POSITION } from '@/scene/globe/positions';
import { LAMP_BASE_POSITION } from '@/scene/lamp/positions';
import { STACK_CENTER_X, STACK_Z } from '@/scene/project-books/stack-config';
import { Globe } from '@/scene/globe/Globe';
import { SkillsCatalog } from '@/scene/skills/SkillsCatalog';
import { Pinboard } from '@/scene/background/Pinboard';
import { WallPictures } from '@/scene/background/WallPictures';
import { deriveActivityStats } from '@/data/github/transform';
import { useDiegeticPresentation } from '@/interaction/camera-dock/presentation';
import { DustMotes } from '@/scene/ambient/DustMotes';
import { LampBreathe } from '@/scene/ambient/LampBreathe';
import { PageFlutter } from '@/scene/ambient/PageFlutter';
import { CoffeeCup } from '@/scene/ambient/CoffeeCup';
import { Plant } from '@/scene/ambient/Plant';
import { Pen } from '@/scene/ambient/Pen';
import { ContactCard } from '@/scene/contact/ContactCard';
import { HeroBook } from '@/scene/hero-book/HeroBook';
import { useNewEvents } from '@/scene/live-activity/useNewEvents';
import { Lightmaps } from '@/scene/lighting/Lightmaps';
import { RealTimeLights } from '@/scene/lighting/RealTimeLights';
import { ProjectBookStack } from '@/scene/project-books/ProjectBookStack';
import { TAB_ORDER } from '@/interaction/tab-order';

// Lazy-load post-processing out of the initial bundle (P9-03). The
// @react-three/postprocessing + postprocessing libraries contribute
// ~30–60 KB gzipped of GPU-only code that never needs to block first scene
// frame — the canvas is already compositing ambient + lamp + desk in frame
// 0, so effects can mount one frame late with zero user-visible pop.
// Suspense fallback is `null` because the cosmetic layer has no meaningful
// placeholder. `verify-bundle-size.mjs` asserts neither 'postprocessing'
// nor '@react-three/postprocessing' chunks land in `/`'s initial manifest
// entry. ColorGrade rides the same boundary via its transitive import from
// Effects.tsx.
const Effects = dynamic(
  () =>
    import('@/scene/post-processing/Effects').then((m) => ({
      default: m.Effects,
    })),
  { ssr: false, loading: () => null },
);
import { useGlobalKeyboard } from '@/interaction/keyboard';
import { usePointerMissed } from '@/interaction/pointer';
import {
  ObjectMarker,
  ObjectMarkerTracker,
  type MarkerElements,
} from '@/interaction/marker/ObjectMarker';
import {
  ObjectNames,
  ObjectNamesTracker,
} from '@/interaction/marker/ObjectNames';
import { sceneStore, useSceneStore } from '@/store/scene-store';
import { HeadSign } from '@/ui/controls/HeadSign';
import { SceneControls } from '@/ui/controls/SceneControls';
import { LiveRegion } from '@/ui/a11y/LiveRegion';
import { IntroOverlay } from '@/ui/intro/IntroOverlay';
import { StartupSequence } from '@/ui/intro/StartupSequence';
import { ProjectPanel } from '@/ui/panels/ProjectPanel';
import { GlobePanel } from '@/ui/panels/GlobePanel';
import { SkillsCatalogPanel } from '@/ui/panels/SkillsCatalogPanel';
import { EventsFeedPanel } from '@/ui/panels/EventsFeedPanel';
import { ContactPanel } from '@/ui/panels/ContactPanel';
import {
  timeOfDayStore,
  useResolvedTimeOfDay,
} from '@/store/time-of-day-store';
import {
  prefsStore,
  subscribeToReducedMotion,
  usePrefsStore,
} from '@/store/prefs-store';
import {
  webcamStreamStore,
  disableWebcam,
  useWebcamStreamStore,
} from '@/store/webcam-stream-store';
import { headStore } from '@/store/head-store';
import { parallaxStore } from '@/store/parallax-store';
import { FaceTracker } from '@/interaction/webcam/FaceTracker';
import { HandsFree } from '@/interaction/webcam/HandsFree';
import { DeviceOrientationListener } from '@/interaction/webcam/DeviceOrientationListener';
import { resolve } from '@/time-of-day/resolve';
import { track } from '@/telemetry/events';
import type { GithubSnapshot } from '@/data/github/types';
import type { Profile } from '@/content/profile';
import type { Project } from '@/content/projects/schemas';

export interface SceneProps {
  githubSnapshot: GithubSnapshot | null;
  profile: Profile;
  projects: Project[];
}

const SURFACE_COLOR = '#0f0c0a';

// Dockable kinds (matches scene-store `isDockableKind`). When the visitor is
// in diegetic presentation mode these render as `<Html transform>` surfaces
// on the dockable object itself and the 2D panel must stay un-mounted — the
// dual-path invariant is "exactly one DOM instance per open panel".
const DOCKABLE_KINDS: ReadonlySet<string> = new Set([
  'project',
  'skills',
  'contact',
]);

const ActivePanelRenderer = ({
  projects,
  profile,
  githubSnapshot,
  newEventIds,
}: {
  projects: Project[];
  profile: Profile;
  githubSnapshot: GithubSnapshot | null;
  newEventIds: Set<string>;
}): React.ReactElement | null => {
  const activePanel = useSceneStore((s) => s.activePanel);
  const phase = useSceneStore((s) => s.phase);
  const presentation = useDiegeticPresentation();
  if (!activePanel || phase === 'closed') return null;
  // Double-mount guard: skip the 2D panel when the dockable surface owns the
  // DOM. Non-dockable kinds (globe, events) always render 2D regardless.
  if (presentation === 'diegetic' && DOCKABLE_KINDS.has(activePanel.kind)) {
    return null;
  }
  const close = () => sceneStore.getState().close();
  if (activePanel.kind === 'project') {
    const project = projects.find((p) => p.id === activePanel.id);
    if (!project) return null;
    return <ProjectPanel project={project} onClose={close} />;
  }
  if (activePanel.kind === 'globe') {
    return <GlobePanel onClose={close} />;
  }
  if (activePanel.kind === 'skills') {
    return <SkillsCatalogPanel onClose={close} />;
  }
  if (activePanel.kind === 'events') {
    return (
      <EventsFeedPanel
        snapshot={githubSnapshot}
        newEventIds={newEventIds}
        onClose={close}
      />
    );
  }
  if (activePanel.kind === 'contact') {
    return <ContactPanel profile={profile} onClose={close} />;
  }
  return null;
};

const HERO_PROJECT_ID = 'atelier';
// Used when GitHub's activity could not be loaded.
const GITHUB_AVATAR =
  'https://avatars.githubusercontent.com/essandhu?size=460';

const ResolvedSceneContent = ({
  lampBulbRef,
  pageMeshRef,
  profile,
  projects,
  githubSnapshot,
}: {
  lampBulbRef: React.RefObject<THREE.Mesh | null>;
  pageMeshRef: React.RefObject<THREE.Mesh | null>;
  profile: Profile;
  projects: Project[];
  githubSnapshot: GithubSnapshot | null;
}): React.ReactElement => {
  const state = useResolvedTimeOfDay();
  // Atelier rides the desk-centre HeroBook (P10-09). Filter it out of
  // the project-book stack so the same project isn't represented by two
  // interactive objects. If no Atelier project is authored (e.g. a
  // fork that drops it), the HeroBook still renders as the entry hero
  // — but falls back to the first project in the manifest for content.
  const hero = projects.find((p) => p.id === HERO_PROJECT_ID) ?? projects[0];
  const stackProjects = projects.filter((p) => p.id !== hero?.id);
  // Derive the pinboard stats from the GitHub snapshot once per snapshot
  // change (pure transform, no I/O). The Pinboard hotspot + cards only
  // mount when a snapshot is available — on the offline/error path the
  // wall shows the framed pictures alone.
  const activityStats = useMemo(
    () => (githubSnapshot ? deriveActivityStats(githubSnapshot) : null),
    [githubSnapshot],
  );
  return (
    <Lightmaps state={state}>
      <RealTimeLights state={state} />
      <Room />
      <WindowView state={state} />
      <DeskContactShadows />
      <WallPictures
        ownerName={profile.name}
        githubAvatar={githubSnapshot?.avatarUrl ?? GITHUB_AVATAR}
      />
      {githubSnapshot && activityStats ? (
        <Pinboard
          stats={activityStats}
          contributions={githubSnapshot.contributions}
        />
      ) : null}
      <Lamp ref={lampBulbRef} />
      {hero ? (
        <HeroBook project={hero} tabIndex={TAB_ORDER.liveActivityBook} />
      ) : null}
      <PhonePlace of="books">
        <ProjectBookStack projects={stackProjects} />
      </PhonePlace>
      <SkillsCatalog />
      <PhonePlace of="globe">
        <Globe />
      </PhonePlace>
      <PhonePlace of="cup">
        <CoffeeCup />
      </PhonePlace>
      <Plant />
      <Pen />
      <ContactCard profile={profile} tabIndex={TAB_ORDER.contactCard} />
      <DustMotes state={state} />
      <LampBreathe targetRef={lampBulbRef} state={state} />
      <PageFlutter targetRef={pageMeshRef} />
    </Lightmaps>
  );
};

// Objects that lift off the desk bring their own (see HeroBook).
const DeskContactShadows = (): React.ReactElement => (
  <>
    <ContactShadow
      at={[LAMP_BASE_POSITION[0], LAMP_BASE_POSITION[2]]}
      size={[0.2, 0.2]}
      radius={0.1}
    />
    <PhonePlace of="globe">
      <ContactShadow
        at={[GLOBE_POSITION[0], GLOBE_POSITION[2]]}
        size={[0.11, 0.11]}
        radius={0.055}
      />
    </PhonePlace>
    <PhonePlace of="cup">
      <ContactShadow
        at={[COFFEE_CUP_POSITION[0], COFFEE_CUP_POSITION[2]]}
        size={[0.11, 0.11]}
        radius={0.055}
      />
    </PhonePlace>
    <ContactShadow
      at={[PEN_POSITION[0], PEN_POSITION[2]]}
      y={DESK_MAT.top}
      size={[0.135, 0.008]}
      yaw={PEN_YAW}
      radius={0.004}
      opacity={0.4}
    />
    <PhonePlace of="books">
      <ContactShadow at={[STACK_CENTER_X, STACK_Z]} size={[0.2, 0.16]} />
    </PhonePlace>
  </>
);

const ResolvedEffects = (): React.ReactElement => {
  const state = useResolvedTimeOfDay();
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  return <Effects state={state} reducedMotion={reducedMotion} />;
};

const useMarkerElements = (): MarkerElements => {
  const halo = useRef<SVGPathElement>(null);
  const ring = useRef<SVGPathElement>(null);
  const fill = useRef<SVGPathElement>(null);
  const label = useRef<HTMLDivElement>(null);
  return useMemo(() => ({ halo, ring, fill, label }), []);
};

export const Scene = (props: SceneProps): React.ReactElement => {
  const lampBulbRef = useRef<THREE.Mesh>(null);
  const pageMeshRef = useRef<THREE.Mesh>(null);
  const firedRef = useRef(false);
  const markerElements = useMarkerElements();
  const namesRef = useRef<HTMLDivElement>(null);
  const headDotRef = useRef<HTMLDivElement>(null);

  const events = useMemo(
    () => props.githubSnapshot?.events ?? [],
    [props.githubSnapshot],
  );
  const newEventIds = useNewEvents(events);

  useGlobalKeyboard();
  const onPointerMissed = usePointerMissed();

  // Reference-capture escape hatch: `?effects=off` skips the post-processing
  // composer so screenshots handed to the Phase-10 artist show clean geometry
  // without the bloom / CA / grain / grade layer the engine applies on top.
  const [effectsDisabled, setEffectsDisabled] = useState(false);
  useEffect(() => {
    const q = new URL(window.location.href).searchParams.get('effects');
    setEffectsDisabled(q === 'off');
  }, []);

  // `?resolution=full` keeps screenshots sharp on machines that draw slowly.
  const [resolution, setResolution] = useState<Resolution>(FULL_RESOLUTION);
  const lowerResolution = (next: Resolution): void => {
    const q = new URL(window.location.href).searchParams.get('resolution');
    if (q !== 'full') setResolution(next);
  };

  const webcamOptIn = usePrefsStore((s) => s.webcamOptIn);
  const deviceOrientationOptIn = usePrefsStore((s) => s.deviceOrientationOptIn);
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  const activeStream = useWebcamStreamStore((s) => s.activeStream);

  useEffect(() => {
    const cleanup = subscribeToReducedMotion();
    // Seed the current value in case the initial seed ran before matchMedia existed.
    prefsStore.setState({ reducedMotion: prefsStore.getState().reducedMotion });
    return cleanup;
  }, []);

  useEffect(() => {
    const resolved = resolve({ url: new URL(window.location.href) });
    timeOfDayStore.getState().ensureInitialized(resolved);
  }, []);

  // Dev-only debug hook consumed by the Playwright webcam-flow spec to read
  // parallax state + confirm stream teardown. Gated so it ships only in dev.
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      process.env.NODE_ENV === 'production'
    ) {
      return;
    }
    // A fast phase can begin and end between two looks from outside.
    const phases: string[] = [sceneStore.getState().phase];
    const stopRecording = sceneStore.subscribe((state, previous) => {
      if (state.phase !== previous.phase) phases.push(state.phase);
    });
    (window as unknown as Record<string, unknown>).__atelier = {
      parallaxOffset: () => parallaxStore.getState().offset,
      // Lets screenshots check the scene from the furthest head positions.
      setParallaxOffset: parallaxStore.getState().setOffset,
      activeStream: () => webcamStreamStore.getState().activeStream,
      // P10-19: expose scene-store phase so e2e specs can wait on phase
      // transitions without racing the dock spring animation tick.
      scenePhase: () => sceneStore.getState().phase,
      scenePhases: () => phases,
      activePanel: () => sceneStore.getState().activePanel,
      headPointer: () => headStore.getState().pointer,
      presentationMode: () => prefsStore.getState().presentationMode,
    };
    return () => {
      stopRecording();
      delete (window as unknown as Record<string, unknown>).__atelier;
    };
  }, []);

  // The choice outlives the page but the camera does not, so a visitor who comes
  // back switches it on again themselves.
  useEffect(() => {
    if (!webcamStreamStore.getState().activeStream) {
      prefsStore.getState().setWebcamOptIn(false);
    }
  }, []);

  const isHeadControlOn = Boolean(webcamOptIn && activeStream && !reducedMotion);
  useEffect(() => {
    if (!isHeadControlOn) return;
    // Enlarges the buttons that the head can press.
    document.body.classList.add('head-control');
    // A camera that is unplugged or taken away ends its tracks.
    const tracks = activeStream?.getTracks() ?? [];
    for (const t of tracks) t.addEventListener('ended', disableWebcam);
    return () => {
      document.body.classList.remove('head-control');
      for (const t of tracks) t.removeEventListener('ended', disableWebcam);
    };
  }, [isHeadControlOn, activeStream]);

  // If reduced-motion flips on mid-session with the webcam active, tear down.
  useEffect(() => {
    if (reducedMotion && webcamOptIn) disableWebcam();
  }, [reducedMotion, webcamOptIn]);

  const onCanvasCreated = () => {
    if (firedRef.current) return;
    firedRef.current = true;
    track({
      name: 'scene.loaded',
      at: performance.now(),
      state: timeOfDayStore.getState().resolved ?? 'evening',
    });
  };

  return (
    <>
      <Canvas
        shadows="percentage"
        dpr={resolution}
        gl={{
          antialias: true,
          alpha: false,
          // Only seen with `?effects=off`; the composer applies its own.
          toneMapping: THREE.AgXToneMapping,
        }}
        onCreated={onCanvasCreated}
        onPointerMissed={onPointerMissed}
        style={{ width: '100%', height: '100dvh', display: 'block' }}
        data-testid="scene-canvas"
      >
        <color attach="background" args={[SURFACE_COLOR]} />
        <Suspense fallback={null}>
          <Camera />
          <AdaptiveResolution onChange={lowerResolution} />
          <SpeedSign />
          <ObjectMarkerTracker elements={markerElements} />
          <ObjectNamesTracker container={namesRef} />
          {/* The head's pointer moves with every frame, behind a panel too. */}
          {isHeadControlOn ? (
            <HandsFree dot={headDotRef} />
          ) : (
            <RestBehindPanel />
          )}
          <ResolvedSceneContent
            lampBulbRef={lampBulbRef}
            pageMeshRef={pageMeshRef}
            profile={props.profile}
            projects={props.projects}
            githubSnapshot={props.githubSnapshot}
          />
          {!effectsDisabled && <ResolvedEffects />}
        </Suspense>
      </Canvas>
      <ObjectMarker elements={markerElements} />
      <ObjectNames container={namesRef} />
      <SceneControls />
      <ResolvedStateMarker />
      <BackgroundAnchors />
      {isHeadControlOn && (
        <>
          <div
            ref={headDotRef}
            aria-hidden="true"
            className="head-dot"
            data-testid="head-dot"
            hidden
          />
          <HeadSign />
        </>
      )}
      {isHeadControlOn && activeStream && (
        <FaceTracker
          stream={activeStream}
          onFrameDrop={(fps) =>
            track({
              name: 'parallax.frame_drop',
              source: 'webcam',
              sampledFps: fps,
            })
          }
          onError={(err) => {
            // The sign says so on screen, with a button to switch it off.
            console.warn('[FaceTracker]', err.message);
          }}
        />
      )}
      {deviceOrientationOptIn && !reducedMotion && (
        <DeviceOrientationListener />
      )}
      <IntroOverlay profile={props.profile} />
      <StartupSequence lampBulbRef={lampBulbRef} />
      <LiveRegion projects={props.projects} />
      <ActivePanelRenderer
        projects={props.projects}
        profile={props.profile}
        githubSnapshot={props.githubSnapshot}
        newEventIds={newEventIds}
      />
    </>
  );
};

const ResolvedStateMarker = (): React.ReactElement => {
  const state = useResolvedTimeOfDay();
  return (
    <div
      aria-hidden="true"
      data-testid="resolved-state"
      data-state={state}
      style={{ position: 'absolute', width: 0, height: 0, opacity: 0 }}
    />
  );
};

const BackgroundAnchors = (): React.ReactElement => (
  <div
    aria-hidden="true"
    data-testid="bookshelf-anchor"
    style={{ display: 'none' }}
  />
);
