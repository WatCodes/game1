import { useEffect, useMemo, useRef, type MouseEvent, type PointerEvent } from 'react';

/** Before a press counts as a hold, then the gap between repeats, speeding up. */
const HOLD_MS = 380;
const FIRST_GAP = 170;
const FASTEST_GAP = 65;

/**
 * Tap once, or hold to keep going. `act` returns false to stop (out of money).
 * A tap still arrives as an ordinary click, so keyboards and VoiceOver work;
 * the click that ends a hold is swallowed so it doesn't buy one more.
 */
export function useHoldRepeat(act: (e: { clientX: number; clientY: number }) => boolean) {
  const latest = useRef(act);
  latest.current = act;
  const timer = useRef(0);
  const held = useRef(false);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return useMemo(() => {
    const stop = () => window.clearTimeout(timer.current);
    return {
      onPointerDown: (e: PointerEvent) => {
        if (e.button !== 0) return;
        const at = { clientX: e.clientX, clientY: e.clientY };
        held.current = false;
        let gap = FIRST_GAP;
        const again = () => {
          held.current = true;
          if (!latest.current(at)) return;
          gap = Math.max(FASTEST_GAP, gap * 0.88);
          timer.current = window.setTimeout(again, gap);
        };
        stop();
        timer.current = window.setTimeout(again, HOLD_MS);
      },
      onPointerUp: stop,
      onPointerLeave: stop,
      onPointerCancel: stop, // the list started scrolling
      onContextMenu: (e: MouseEvent) => e.preventDefault(),
      onClick: (e: MouseEvent) => {
        stop();
        if (held.current) {
          held.current = false;
          return;
        }
        latest.current(e);
      },
    };
  }, []);
}
