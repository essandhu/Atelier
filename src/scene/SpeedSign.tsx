'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { rendererName } from '@/scene/AdaptiveResolution';

const INTERVAL_SECONDS = 1;

/**
 * `?speed=show` prints how fast and how sharp the scene is drawn, in the corner
 * of the screen. It makes a screenshot from any phone say what is going on.
 */
export const SpeedSign = (): null => {
  const gl = useThree((s) => s.gl);
  const sign = useRef<HTMLElement | null>(null);
  const seenRef = useRef({ frames: 0, seconds: 0, longest: 0 });
  const sharpness = useRef<string[]>([]);

  useEffect(() => {
    if (new URL(window.location.href).searchParams.get('speed') !== 'show') {
      return;
    }
    const output = document.createElement('output');
    output.dataset.testid = 'speed-sign';
    output.style.cssText =
      'position:fixed;left:0;bottom:0;z-index:60;padding:6px 8px;max-width:60vw;' +
      'background:#000c;color:#fff;font:12px/1.4 monospace;white-space:pre-wrap;' +
      'pointer-events:none';
    document.body.append(output);
    sign.current = output;
    return () => {
      output.remove();
      sign.current = null;
    };
  }, []);

  useFrame((_, delta) => {
    if (!sign.current) return;
    const seen = seenRef.current;
    seen.frames += 1;
    seen.seconds += delta;
    seen.longest = Math.max(seen.longest, delta);
    const ratio = gl.getPixelRatio().toFixed(2);
    if (sharpness.current.at(-1) !== ratio) sharpness.current.push(ratio);
    if (seen.seconds < INTERVAL_SECONDS) return;
    sign.current.textContent = [
      `${Math.round(seen.frames / seen.seconds)} frames/s, longest ${Math.round(seen.longest * 1000)} ms`,
      `sharpness ${sharpness.current.join(' > ')} of ${window.devicePixelRatio.toFixed(2)}`,
      `${gl.domElement.width} x ${gl.domElement.height}`,
      rendererName(gl),
    ].join('\n');
    seenRef.current = { frames: 0, seconds: 0, longest: 0 };
  });
  return null;
};
