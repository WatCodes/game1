import { useGame } from '../../store/gameStore';
import { formatShort } from '../../engine/format';
import { getTier } from '../../content/tiers';
import { useCallback } from 'react';
import { atEvent, fx } from '../feedback';
import { CALM, catFront, FURS, type Fur } from '../world/cat';
import type { C2D } from '../world/ink';
import { Sprite } from './Sprite';

/** The gods are cats. Of course they are. */
const GODS: Record<string, Fur> = {
  hermes: { ...FURS[1], hat: 'winged' },
  hypnos: { ...FURS[4], hat: 'nightcap' },
  plutus: { ...FURS[2], hat: 'coins' },
  athena: { ...FURS[1], white: '#eef3ff', hat: 'helmet' },
  atlas: { ...FURS[3], hat: 'globe' },
  daedalus: { ...FURS[4], white: '#e9e2ff', hat: 'goggles' },
  zeus: { coat: '#ffffff', shade: '#ccd3e6', eye: '#5cc8f2', hat: 'thunder' },
  demeter: { ...FURS[0], hat: 'wheat' },
  hephaestus: { ...FURS[4], stripe: '#35304a', hat: 'smith' },
  chronos: { ...FURS[2], points: '#8b74c8', hat: 'hourglass' },
};

/** Head and shoulders in a niche. A god not yet reached is only a shape. */
function GodPortrait({ id, met }: { id: string; met: boolean }) {
  const paint = useCallback(
    (ctx: C2D, t: number) => {
      ctx.translate(0, 21);
      ctx.scale(0.78, 0.78);
      catFront(ctx, GODS[id] ?? FURS[0], { t: met ? t : 1, face: { ...CALM, blink: met && t % 4.1 < 0.15 ? 1 : 0 } });
    },
    [id, met],
  );
  return (
    <div className="-my-0.5 -ml-1 shrink-0 overflow-hidden rounded-[13px] border-[2.5px]" style={{ borderColor: 'var(--ink)', background: met ? 'linear-gradient(#8a63e0, #c9a2ff)' : 'var(--bg-raised)' }}>
      <div style={{ filter: met ? undefined : 'brightness(0) opacity(.55)' }}>
        <Sprite paint={paint} width={58} height={62} />
      </div>
    </div>
  );
}

/**
 * The Pantheon (docs/LEGACY.md): permanent gifts bought with KP. Lives in the
 * Ascend popup beside the button that earns the KP, so the loop "ascend → pick
 * a gift → climb faster" reads as one place.
 *
 * Locked gods are listed, not hidden — seeing Hephaestus waiting at a later
 * era is the reason to keep climbing into the Aether.
 */
export function PantheonPanel() {
  const pantheon = useGame((s) => s.display.pantheon);
  const kp = useGame((s) => s.display.kp);
  const buy = useGame((s) => s.actions.buyPantheonGift);

  return (
    <div className="card p-3.5">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-[20px] text-ascend">The Pantheon</h2>
        <span className="font-mono text-xs">
          <span className="text-ascend">{formatShort(pantheon.balance)}</span>
          <span className="text-ink-dim"> KP to spend</span>
        </span>
      </div>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-dim">
        Gifts are forever. Spending KP never lowers your bonus — that counts all {formatShort(kp)} KP you’ve earned.
      </p>

      <div className="mt-2.5 flex flex-col gap-1.5">
        {pantheon.gifts.map((g) => {
          const maxed = g.level >= g.max;
          return (
            <div
              key={g.id}
              className="flex items-center gap-2.5 well px-3 py-2.5"
              style={{ opacity: g.unlocked ? 1 : 0.7 }}
            >
              <GodPortrait id={g.id} met={g.unlocked} />
              <div className="min-w-0 flex-1">
                <div className="text-[14.5px] font-extrabold">
                  {g.god} · {g.name}
                  <span className="ml-1.5 font-mono text-[12px] font-normal text-ink-dim">
                    {g.max === Infinity ? `lv ${g.level}` : `${g.level}/${g.max}`}
                  </span>
                </div>
                <div className="text-[12.5px] leading-snug text-ink-dim">
                  {g.unlocked ? g.desc : `Unlocks in the ${getTier(g.unlockTier).era}`}
                </div>
              </div>
              {g.unlocked &&
                (maxed ? (
                  <span className="shrink-0 font-mono text-[12px] uppercase text-ok">max</span>
                ) : (
                  <button
                    className="btn btn-violet shrink-0 px-3 pt-1.5 font-display text-[14px]"
                    disabled={!g.affordable}
                    onClick={(e) => {
                      if (buy(g.id)) fx.gift(atEvent(e), 'Gift received');
                      else fx.deny();
                    }}
                  >
                    {formatShort(g.cost)} KP
                  </button>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
