import { useEffect, useRef } from 'react';
import { useGame } from '../../store/gameStore';
import { formatShort } from '../../engine/format';
import { WALTER_FUR } from '../world/cat';
import { CatPortrait } from './CatPortrait';
import { StarIcon } from './icons';

/**
 * The prestige payoff: a full-screen takeover, no HUD. Each piece lands on its
 * own beat — what you're leaving, Walter arriving, what you became, what you
 * earned. There's no auto-dismiss; it ends when the player begins the next age.
 */
export function AscensionOverlay() {
  const cinematic = useGame((s) => s.cinematic);
  const dismissCinematic = useGame((s) => s.actions.dismissCinematic);
  const ctaRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!cinematic) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissCinematic();
    };
    window.addEventListener('keydown', onKey);
    // Focus the CTA once it has actually faded in (1.8s), so screen readers
    // and keyboard users land on it rather than on an invisible control.
    const t = window.setTimeout(() => ctaRef.current?.focus(), 1900);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [cinematic, dismissCinematic]);

  if (!cinematic) return null;

  return (
    <div
      className="cine-bg fixed inset-0 z-50 flex overflow-hidden flex-col items-center justify-center px-8 text-center"
      role="dialog"
      aria-modal="true"
      aria-label={`Ascended to ${cinematic.era}`}
    >
      <div className="cine-rays spin-slow absolute left-1/2 top-[42%] -ml-[480px] -mt-[480px] h-[960px] w-[960px]" aria-hidden />

      <div className="cine-item relative text-[15px] font-extrabold text-ink-dim" style={{ animationDelay: '.1s' }}>
        Farewell, {cinematic.fromEra}
      </div>

      <div className="cine-item relative mt-5" style={{ animationDelay: '.45s' }}>
        <div className="floaty">
          <CatPortrait fur={WALTER_FUR} width={250} height={200} scale={2.5} />
        </div>
      </div>

      {cinematic.kardashevLabel && (
        <div
          className="cine-item relative mt-3 rounded-full border-[2.5px] px-4 py-0.5 font-display text-[16px]"
          style={{ background: 'var(--violet)', borderColor: 'var(--ink)', color: 'var(--ink)', animationDelay: '.95s' }}
        >
          Kardashev {cinematic.kardashevLabel}
        </div>
      )}
      <h2
        className="cine-item relative mt-2 font-display text-[46px] leading-[1.02]"
        style={{ color: 'var(--amber)', WebkitTextStroke: '9px var(--ink)', paintOrder: 'stroke fill', animationDelay: '1.1s' }}
      >
        {cinematic.era}
      </h2>
      <p className="cine-item relative mt-3 max-w-[280px] text-[16px] leading-snug" style={{ animationDelay: '1.3s' }}>
        You now power {cinematic.scaleCopy}.
      </p>

      <div className="cine-item card relative mt-5 flex items-center gap-2 px-5 py-2" style={{ animationDelay: '1.5s' }}>
        <StarIcon size={28} />
        <span className="font-display text-[24px] text-ascend">+{formatShort(cinematic.kpGained)}</span>
        <span className="text-[14px] font-extrabold">Kardashev Points</span>
      </div>

      <button
        ref={ctaRef}
        className="cine-item btn btn-gold !absolute inset-x-6 bottom-[calc(env(safe-area-inset-bottom,0px)+28px)] pb-4 pt-3.5 font-display text-[19px]"
        style={{ animationDelay: '1.8s' }}
        onClick={dismissCinematic}
      >
        Begin the {cinematic.era}
      </button>
    </div>
  );
}
