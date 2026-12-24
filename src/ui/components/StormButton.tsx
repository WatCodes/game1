import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../store/gameStore';
import { CONFIG } from '../../content/config';
import { fx } from '../feedback';
import { PLAY, useVideo } from '../hooks/useVideo';

/** After a strike, before the offer: long enough that the finger has left. */
const REST_MS = 1800;

/**
 * Under a spent altar: a video for a full charge and a peak to spend it in.
 * It fires on pointerup for the altar's own reason (see Courtyard), and only for
 * a press that began on it.
 */
export function StormButton({ idle }: { idle: boolean }) {
  const can = useGame((s) => s.display.ads.canStorm);
  const offered = useGame((s) => s.display.ads.offer !== null); // one ask at a time
  const watchForStorm = useGame((s) => s.actions.watchForStorm);
  const [busy, play] = useVideo(watchForStorm);
  const [rested, setRested] = useState(false);
  const pressed = useRef(false);
  const open = can && idle && !offered;

  useEffect(() => {
    setRested(false);
    if (!open) return;
    const t = window.setTimeout(() => setRested(true), REST_MS);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!open || !rested) return null;
  const go = () => {
    fx.tap();
    play();
  };
  return (
    <button
      className="badge-in btn btn-gold pointer-events-auto !absolute w-max !rounded-full px-3.5 pb-2 pt-1.5 font-display text-[13.5px]"
      style={{ translate: '-50% 0' }}
      disabled={busy}
      onPointerDown={() => {
        pressed.current = true;
      }}
      onPointerUp={() => {
        if (pressed.current) go();
        pressed.current = false;
      }}
      onPointerLeave={() => {
        pressed.current = false;
      }}
      onPointerCancel={() => {
        pressed.current = false;
      }}
      onClick={(e) => {
        if (e.detail === 0) go();
      }}
      aria-label={`${PLAY ? 'Watch a video for' : 'Call'} a storm: a full altar, paying ×${CONFIG.PEAK_MULT}`}
    >
      {PLAY ? `${PLAY}Watch: ` : 'Storm: '}next bolt ×{CONFIG.PEAK_MULT}
    </button>
  );
}
