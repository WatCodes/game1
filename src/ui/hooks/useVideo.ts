import { useCallback, useRef, useState } from 'react';
import { adsAvailable } from '../../platform/ads';

/** Leads every button that plays a video, and only those. The web build has none to play. */
export const PLAY = adsAvailable() ? '▶ ' : '';

/**
 * One tap, one video. `watch` resolves true if the reward was paid, and only
 * then is there anything to celebrate.
 */
export function useVideo(watch: () => Promise<boolean>, paid?: () => void): [busy: boolean, play: () => void] {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const play = useCallback(() => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    void watch()
      .then((ok) => ok && paid?.())
      .finally(() => {
        running.current = false;
        setBusy(false);
      });
  }, [watch, paid]);
  return [busy, play];
}
