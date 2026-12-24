import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../store/gameStore';
import { formatShort } from '../../engine/format';
import { fx } from '../feedback';
import { WALTER_FUR } from '../world/cat';
import { runFlight } from '../world/flight';
import type { HatId } from '../world/hats';
import { StarIcon } from './icons';
import { PLAY, useVideo } from '../hooks/useVideo';

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * The prestige payoff: a full-screen takeover, no HUD. The Wonder is struck one
 * last time, Walter rides the bolt out of the old age (world/flight.ts), and
 * then the title card lands piece by piece. A tap skips the flight. There's no
 * auto-dismiss; it ends when the player begins the next age.
 */
export function AscensionOverlay() {
  const cinematic = useGame((s) => s.cinematic);
  const hat = useGame((s) => s.display.hat);
  const dismissCinematic = useGame((s) => s.actions.dismissCinematic);
  const watchForAscendBonus = useGame((s) => s.actions.watchForAscendBonus);
  const [watching, watch] = useVideo(watchForAscendBonus, fx.gift);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const flight = useRef<ReturnType<typeof runFlight> | null>(null);
  const [arrived, setArrived] = useState(false);
  const fromTier = cinematic?.fromTier;

  useEffect(() => {
    if (fromTier === undefined || !canvas.current) return;
    setArrived(false);
    const run = runFlight(canvas.current, fromTier, hat ? { ...WALTER_FUR, hat: hat as HatId } : WALTER_FUR, reduceMotion(), (beat) => {
      if (beat === 'strike') fx.thunder();
      else {
        fx.ascend();
        setArrived(true);
      }
    });
    flight.current = run;
    return run.stop;
    // The hat can't change while this is up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromTier]);

  useEffect(() => {
    if (!cinematic || !arrived) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissCinematic();
    };
    window.addEventListener('keydown', onKey);
    // Focus the CTA once it has actually faded in, so screen readers and
    // keyboard users land on it rather than on an invisible control.
    const t = window.setTimeout(() => ctaRef.current?.focus(), 1300);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [cinematic, arrived, dismissCinematic]);

  if (!cinematic) return null;

  return (
    <div
      className="cine-bg fixed inset-0 z-50 overflow-hidden text-center"
      role="dialog"
      aria-modal="true"
      aria-label={`Ascended to ${cinematic.era}`}
      onPointerDown={() => flight.current?.skip()}
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />

      {arrived && (
        <>
          <div className="absolute inset-x-8 top-[41%] flex flex-col items-center [@media(max-height:700px)]:inset-x-5 [@media(max-height:700px)]:top-[38%]">
            <div className="cine-item text-[15px] font-extrabold text-ink-dim [@media(max-height:700px)]:hidden">Farewell, {cinematic.fromEra}</div>
            {cinematic.kardashevLabel && (
              <div
                className="cine-item mt-3 [@media(max-height:700px)]:mt-1 rounded-full border-[2.5px] px-4 py-0.5 font-display text-[16px]"
                style={{ background: 'var(--violet)', borderColor: 'var(--ink)', color: 'var(--ink)', animationDelay: '.2s' }}
              >
                Kardashev {cinematic.kardashevLabel}
              </div>
            )}
            <h2
              className="cine-item mt-2 font-display text-[46px] leading-[1.02] [@media(max-height:700px)]:mt-1 [@media(max-height:700px)]:text-[33px] [@media(max-height:600px)]:text-[27px]"
              style={{ color: 'var(--amber)', WebkitTextStroke: '9px var(--ink)', paintOrder: 'stroke fill', animationDelay: '.35s' }}
            >
              {cinematic.era}
            </h2>
            <p className="cine-item mt-3 max-w-[280px] text-[16px] leading-snug [@media(max-height:700px)]:mt-1 [@media(max-height:700px)]:text-[14px]" style={{ animationDelay: '.55s' }}>
              You now power {cinematic.scaleCopy}.
            </p>
            <div className="cine-item card mt-5 [@media(max-height:700px)]:mt-2 flex items-center gap-2 px-5 py-2" style={{ animationDelay: '.75s' }}>
              <StarIcon size={28} />
              <span className="font-display text-[24px] text-ascend">+{formatShort(cinematic.kpGained + (cinematic.bonusTaken ? cinematic.kpBonus : 0))}</span>
              <span className="text-[14px] font-extrabold">Kardashev Points</span>
            </div>
          </div>
          <div className="absolute inset-x-6 bottom-[calc(env(safe-area-inset-bottom,0px)+24px)] flex flex-col gap-2.5">
            {!cinematic.bonusTaken && cinematic.kpBonus > 0 && (
              <button
                className="cine-item btn flex items-center justify-center gap-1.5 pb-3 pt-2.5 font-display text-[17px] [@media(max-height:600px)]:pb-2.5 [@media(max-height:600px)]:pt-2 [@media(max-height:600px)]:text-[14.5px]"
                style={{ background: 'var(--violet)', color: 'var(--ink)', animationDelay: '1.3s' }}
                disabled={watching}
                onClick={watch}
              >
                {PLAY}+{formatShort(cinematic.kpBonus)} more Kardashev Points
              </button>
            )}
            <button
              ref={ctaRef}
              className="cine-item btn btn-gold pb-4 pt-3.5 font-display text-[19px] [@media(max-height:600px)]:pb-3 [@media(max-height:600px)]:pt-2.5 [@media(max-height:600px)]:text-[15.5px]"
              style={{ animationDelay: '1.1s' }}
              disabled={watching}
              onClick={dismissCinematic}
            >
              Begin the {cinematic.era}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
