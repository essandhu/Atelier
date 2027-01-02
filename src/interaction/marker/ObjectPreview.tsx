'use client';

import { useEffect, useState } from 'react';
import type { Pictures } from '@/content/projects/schemas';
import { savesData } from '@/lib/saves-data';
import { useMediaQuery } from '@/lib/use-narrow-viewport';
import { usePrefsStore } from '@/store/prefs-store';

// Passing over a book on the way to another one does not load its clip.
const REST_MS = 350;
// The picture would cover most of the desk.
const CRAMPED = '(max-width: 640px), (max-height: 560px)';

/**
 * The demo of a project, small, above its name. It plays as long as the book is
 * pointed out, and stays a still for visitors who asked for less motion or data.
 */
export const ObjectPreview = ({
  demo,
}: {
  demo: Pictures['demo'];
}): React.ReactElement | null => {
  const isCramped = useMediaQuery(CRAMPED);
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  const [hasRested, setHasRested] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (reducedMotion || savesData()) return;
    const id = window.setTimeout(() => setHasRested(true), REST_MS);
    return () => window.clearTimeout(id);
  }, [reducedMotion]);

  if (isCramped) return null;
  const { width, height, src, video } = demo;
  return (
    <div className="object-preview" data-testid="object-preview">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} width={width} height={height} alt="" />
      {hasRested && !reducedMotion ? (
        <video
          autoPlay
          muted
          loop
          playsInline
          width={width}
          height={height}
          data-playing={isPlaying}
          onPlaying={() => setIsPlaying(true)}
        >
          <source src={`${video}.mp4`} type="video/mp4" />
          <source src={`${video}.webm`} type="video/webm" />
        </video>
      ) : null}
    </div>
  );
};
