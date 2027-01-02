'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { PauseIcon, PlayIcon } from 'lucide-react';
import type { Pictures } from '@/content/projects/schemas';
import { usePrefsStore } from '@/store/prefs-store';

/**
 * Set on a copy of a page that turns: the picture to show instead of a second
 * video. Empty for the demo's own still.
 */
export const StillFrame = createContext<string | null>(null);

/** What a playing video shows now, so that a turning page can keep showing it. */
export const captureFrame = (video: HTMLVideoElement | null): string => {
  if (!video || video.readyState < 2) return '';
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d')?.drawImage(video, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.85);
};

const savesData = (): boolean =>
  (navigator as { connection?: { saveData?: boolean } }).connection
    ?.saveData === true;

/**
 * A silent, looping demo. It plays by itself unless the visitor asked for less
 * motion or less data, and can always be stopped and started.
 */
export const DemoVideo = ({
  demo,
  isShown,
}: {
  demo: Pictures['demo'];
  isShown: boolean;
}): React.ReactElement => {
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  const still = useContext(StillFrame);
  const ref = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  // What the visitor asked for with the button, if anything.
  const [wish, setWish] = useState<boolean | null>(null);
  const plays = isShown && (wish ?? !(reducedMotion || savesData()));

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (!plays) {
      video.pause();
      return;
    }
    // Refused by some browsers in power saving mode. The button still works.
    video.play()?.catch(() => setIsPlaying(false));
  }, [plays]);

  const { width, height, alt, src } = demo;
  if (still !== null) {
    return (
      <div className="picture-book-demo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={still || src} width={width} height={height} alt="" />
      </div>
    );
  }
  return (
    <div className="picture-book-demo">
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="none"
        poster={src}
        width={width}
        height={height}
        role="img"
        aria-label={alt}
        data-testid="demo-video"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      >
        <source src={`${demo.video}.mp4`} type="video/mp4" />
        <source src={`${demo.video}.webm`} type="video/webm" />
      </video>
      <button
        type="button"
        aria-label={isPlaying ? 'Pause the demo' : 'Play the demo'}
        onClick={() => {
          setWish(!isPlaying);
          // A wish that was already there changes nothing, so act on it here.
          if (isPlaying) ref.current?.pause();
          else ref.current?.play()?.catch(() => {});
        }}
      >
        {isPlaying ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
      </button>
    </div>
  );
};
