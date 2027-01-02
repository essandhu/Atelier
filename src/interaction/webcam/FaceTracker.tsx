'use client';

import { useEffect, useRef } from 'react';
import { headStore } from '@/store/head-store';
import { parallaxStore } from '@/store/parallax-store';
import { createHeadFollower, readHead } from '@/interaction/webcam/parallax';

const loadVision = () => import('@mediapipe/tasks-vision');

// On this site, never on someone else's: the page may load no other scripts,
// and nobody else learns that a visitor switched their camera on. The wasm
// files are copied from the installed package by scripts/copy-head-tracking.mjs.
export const WASM_BASE = '/head-tracking/wasm';
export const MODEL_URL = '/head-tracking/face_landmarker.task';

const FRAME_BUDGET_MS = 16;
const FRAME_DROP_SAMPLE_WINDOW_MS = 5000;
/** Webcams send about 30 pictures a second. */
const MIN_PICTURE_GAP_MS = 28;
/** A blink of the tracker should not pause anything. */
const LOST_AFTER_MS = 350;

interface FaceLandmarkerLike {
  detectForVideo(
    video: HTMLVideoElement,
    timestamp: number,
  ): { facialTransformationMatrixes?: Array<{ data: number[] }> };
  close(): void;
}

export interface FaceTrackerProps {
  stream: MediaStream;
  onFrameDrop?: (sampledFps: number) => void;
  onError?: (err: Error) => void;
}

/**
 * Finds the visitor's head in the webcam picture, on their own device, and
 * passes on where it is: to the camera (`parallaxStore`) and to hands-free
 * control (`headStore`). The stream belongs to the caller, who also stops it.
 */
export const FaceTracker = ({
  stream,
  onFrameDrop,
  onError,
}: FaceTrackerProps): React.ReactElement => {
  const videoRef = useRef<HTMLVideoElement>(null);
  // In refs, so that a new function from the parent does not restart tracking.
  const onFrameDropRef = useRef(onFrameDrop);
  const onErrorRef = useRef(onError);
  onFrameDropRef.current = onFrameDrop;
  onErrorRef.current = onError;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let isCancelled = false;
    let landmarker: FaceLandmarkerLike | null = null;
    let raf = 0;
    const follow = createHeadFollower();
    const { setStatus, setPointer } = headStore.getState();
    let lastPictureTime = -1;
    let lastLookMs = -Infinity;
    let lastFaceMs = -Infinity;
    let windowStart = performance.now();
    let frameCount = 0;
    let frameDurationSum = 0;

    const fail = (err: unknown): void => {
      if (isCancelled) return;
      cancelAnimationFrame(raf);
      setStatus('failed');
      parallaxStore.getState().reset();
      onErrorRef.current?.(err instanceof Error ? err : new Error(String(err)));
    };

    const look = (now: number): void => {
      const result = landmarker!.detectForVideo(video, now);
      const matrix = result.facialTransformationMatrixes?.[0]?.data;
      const update = follow(matrix ? readHead(matrix) : null, now / 1000);
      if (update) {
        lastFaceMs = now;
        parallaxStore.getState().setOffset(update.offset);
        setStatus(update.pointer ? 'tracking' : 'settling');
        setPointer(update.pointer);
      } else if (now - lastFaceMs > LOST_AFTER_MS) {
        parallaxStore.getState().reset();
        setStatus('looking');
      }
    };

    const measure = (duration: number): void => {
      frameCount += 1;
      frameDurationSum += duration;
      const elapsed = performance.now() - windowStart;
      if (elapsed < FRAME_DROP_SAMPLE_WINDOW_MS) return;
      if (frameDurationSum / frameCount > FRAME_BUDGET_MS) {
        onFrameDropRef.current?.(frameCount / (elapsed / 1000));
      }
      windowStart = performance.now();
      frameCount = 0;
      frameDurationSum = 0;
    };

    const tick = (): void => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      if (
        video.readyState < 2 ||
        video.currentTime === lastPictureTime ||
        now - lastLookMs < MIN_PICTURE_GAP_MS
      ) {
        return;
      }
      lastPictureTime = video.currentTime;
      lastLookMs = now;
      try {
        look(now);
      } catch (err) {
        fail(err);
        return;
      }
      measure(performance.now() - now);
    };

    const init = async (): Promise<void> => {
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      const [vision] = await Promise.all([loadVision(), video.play()]);
      const files = await vision.FilesetResolver.forVisionTasks(WASM_BASE);
      const made = (await vision.FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL_URL },
        runningMode: 'VIDEO',
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: true,
        numFaces: 1,
      })) as unknown as FaceLandmarkerLike;
      if (isCancelled) {
        made.close();
        return;
      }
      landmarker = made;
      setStatus('looking');
      raf = requestAnimationFrame(tick);
    };

    setStatus('starting');
    init().catch(fail);

    return () => {
      isCancelled = true;
      cancelAnimationFrame(raf);
      landmarker?.close();
      setStatus('off');
      parallaxStore.getState().reset();
      video.srcObject = null;
    };
  }, [stream]);

  return (
    <video
      ref={videoRef}
      data-testid="face-tracker-video"
      aria-hidden="true"
      style={{
        position: 'absolute',
        width: 1,
        height: 1,
        opacity: 0,
        pointerEvents: 'none',
        left: -9999,
      }}
    />
  );
};
