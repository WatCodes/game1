import { memo, useEffect, useRef } from 'react';
import { useGame, type CrewSlotView, type SourceView } from '../../store/gameStore';
import { formatPower, formatShort } from '../../engine/format';
import { MANAGER_BY_ID } from '../../content/crew';
import { bioFor } from '../world/roster';
import { atEvent, fx } from '../feedback';
import { useHoldRepeat } from '../hooks/useHoldRepeat';
import { CoinIcon, LockIcon } from './icons';
import { HeroPortrait } from './HeroPortrait';
import { StationSprite } from './StationSprite';

export const SourceRow = memo(function SourceRow({ src, slot, tier, credits, crew }: { src: SourceView; slot: number; tier: number; credits: number; /** Absent until cats start to tire. */ crew?: CrewSlotView }) {
  const buySource = useGame((s) => s.actions.buySource);
  const toggleAutomation = useGame((s) => s.actions.toggleAutomation);

  // Restart the row's squash on every purchase without remounting its buttons,
  // which would swallow the next tap of a fast run.
  const card = useRef<HTMLDivElement>(null);
  const owned = useRef(src.owned);
  useEffect(() => {
    if (src.owned > owned.current && card.current) {
      card.current.classList.remove('row-pop');
      void card.current.offsetWidth;
      card.current.classList.add('row-pop');
    }
    owned.current = src.owned;
  }, [src.owned]);

  if (!src.unlocked) {
    return (
      <div className="well striped flex items-center gap-2.5 px-3 py-3 text-ink-dim">
        <LockIcon size={26} />
        <span className="flex-1 font-display text-[16px]">{src.name}</span>
        <span className="text-[12px]">Unlock it in the Lab</span>
      </div>
    );
  }

  const warn = src.nextUnitNet <= 0 && src.owned > 0;
  // Progress from the last doubling to the next, so the bar empties on success.
  const frac = Math.min(1, src.owned / src.nextMilestoneAt);

  return (
    <div ref={card} className="card flex flex-col px-3 pb-3 pt-2.5">
      <div className="flex gap-2.5">
        <StationSprite id={src.id} slot={slot} tier={tier} owned={src.owned} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate font-display text-[18px] leading-tight">{src.name}</span>
            {src.automated && (
              <button
                className={`btn px-2 text-[11px] ${src.autoPaused ? '' : 'btn-green'}`}
                aria-pressed={!src.autoPaused}
                aria-label={`Auto-buy for ${src.name}: ${src.autoPaused ? 'paused' : 'active'}`}
                onClick={() => toggleAutomation(src.id)}
              >
                {src.autoPaused ? 'Auto off' : 'Auto on'}
              </button>
            )}
            <span key={src.owned} className="count-pop font-display text-[20px] leading-none">
              ×{src.owned}
            </span>
          </div>
          <div className="mt-0.5 flex items-baseline justify-between text-[12.5px] font-extrabold">
            <span>
              {src.owned > 0 ? <span className="text-volt">+{formatPower(src.output)}/s</span> : <span className="text-ink-dim">Not built yet</span>}
              {src.upkeep > 0 && <span className="ml-1.5 text-ink-dim">−{formatPower(src.upkeep)} upkeep</span>}
            </span>
            {src.milestoneMult > 1 && <span className="text-ok">×{formatShort(src.milestoneMult)} bonus</span>}
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="bar bar-slim flex-1" aria-hidden>
              <span style={{ width: `${frac * 100}%` }} />
        </div>
            <span className="shrink-0 text-[11.5px] font-extrabold text-ink-dim">
              {src.toNextMilestone} to <span className="text-volt">×2</span>
            </span>
          </div>
        </div>
          </div>
      {warn && <p className="mt-1.5 text-[12px] leading-snug text-danger">The next one costs more to run than it makes. Push to the ×2, or research efficiency.</p>}
      {crew && src.owned > 0 && <Shift crew={crew} cat={bioFor(src.id)?.name ?? 'Your cat'} />}
      <div className="mt-2.5 grid grid-cols-4 gap-1.5">
        <BuyButton label="Buy 1" cost={src.cost1} gain={src.gain1} affordable={credits >= src.cost1} main onBuy={() => buySource(src.id, 1)} />
        <BuyButton label="Buy 10" cost={src.cost10} gain={src.gain10} affordable={credits >= src.cost10} onBuy={() => buySource(src.id, 10)} />
        <BuyButton
          label="To ×2"
          sub={`+${src.nextCount}`}
          cost={src.nextCost}
          gain={src.gainNext}
          affordable={credits >= src.nextCost}
          onBuy={() => buySource(src.id, src.nextCount)}
        />
        <BuyButton
          label="Max"
          sub={`+${src.maxCount}`}
          cost={src.maxCount > 0 ? src.maxCost : undefined}
          gain={src.gainMax}
          affordable={src.maxCount > 0}
          onBuy={() => buySource(src.id, 'max')}
        />
      </div>
    </div>
  );
});

/**
 * Who's on this line, how tired its cat is, and a way to wake it from here.
 * Under the Buy buttons on a short screen, where it would push them off the sheet.
 */
function Shift({ crew, cat }: { crew: CrewSlotView; cat: string }) {
  const wake = useGame((s) => s.actions.wakeCat);
  const lead = crew.helpers[0];
  const boost = Math.round((crew.mult - 1) * 100);
  return (
    <div className="well mt-2 flex min-h-[38px] shrink-0 items-center gap-2 overflow-hidden px-2 text-[12px] font-extrabold [@media(max-height:700px)]:order-last">
      {lead && <HeroPortrait id={lead} size={34} />}
      <span className="min-w-0 flex-1 truncate text-ink-dim">
        {lead ? MANAGER_BY_ID[lead].name : crew.asleep ? `${cat} is asleep` : 'No manager'}
        {lead && boost > 0 && <span className="ml-1.5 text-ok">+{boost}%</span>}
      </span>
      {crew.asleep ? (
        <button
          className="btn btn-gold my-1 shrink-0 px-3 pt-0.5 font-display text-[14px]"
          onClick={(e) => {
            if (wake(crew.slot)) fx.wake(atEvent(e));
          }}
        >
          Wake {cat}
        </button>
      ) : (
        <div className="bar bar-slim w-20 shrink-0" role="img" aria-label={`Energy ${Math.ceil(crew.energy * 100)}%`}>
          <span style={{ width: `${crew.energy * 100}%`, backgroundColor: crew.energy < 0.2 ? 'var(--danger)' : 'var(--ok)' }} />
        </div>
      )}
    </div>
  );
}

function BuyButton({
  label,
  sub,
  cost,
  gain,
  affordable,
  main,
  onBuy,
}: {
  label: string;
  sub?: string;
  cost: number | undefined;
  gain: number;
  affordable: boolean;
  main?: boolean;
  /** Returns how many were bought. */
  onBuy: () => number;
}) {
  const press = useHoldRepeat((e) => {
    const bought = onBuy() > 0;
    if (bought) fx.buy(atEvent(e), gain > 0 ? `+${formatPower(gain)}/s` : undefined);
    else fx.deny();
    return bought;
  });
  return (
    <button
      className={`btn flex min-w-0 flex-col items-center px-0.5 pt-1.5 ${main ? 'btn-gold' : 'btn-blue'}`}
      disabled={!affordable}
      {...press}
      aria-label={`${label}${sub ? ` (${sub})` : ''} for ${cost !== undefined ? formatShort(cost) : 'no'} Credits, adds ${formatPower(gain)} per second`}
    >
      <span className="font-display text-[14px] leading-none">
        {label}
        {sub && <span className="ml-0.5 text-[10.5px] opacity-75">{sub}</span>}
      </span>
      <span className="mt-1 flex items-center gap-0.5 text-[12px] font-black leading-none">
        <CoinIcon size={13} />
        {cost !== undefined ? formatShort(cost) : 'none'}
      </span>
      <span className="mt-1 whitespace-nowrap text-[10.5px] font-extrabold leading-none opacity-80">{gain > 0 ? `+${formatPower(gain)}` : 'no gain'}</span>
    </button>
  );
}
