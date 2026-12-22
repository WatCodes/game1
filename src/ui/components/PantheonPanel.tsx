import { useGame } from '../../store/gameStore';
import { formatShort } from '../../engine/format';
import { getTier } from '../../content/tiers';
import { atEvent, fx } from '../feedback';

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
              style={{ opacity: g.unlocked ? 1 : 0.55 }}
            >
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
                      if (buy(g.id)) fx.upgrade(atEvent(e), 'Gift received');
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
