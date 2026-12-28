import type { ReactNode } from 'react';
import { useGame } from '../../store/gameStore';
import { formatShort, formatTime } from '../../engine/format';
import { CONFIG } from '../../content/config';
import { BoltIcon, CoinIcon } from './icons';
import { AdBoostRow } from './AdBoostRow';
import { PatronCard } from './PatronCard';
import { CurrencyVideoCard, PacksCard, SocialsCard } from './StoreCards';
import { atEvent, fx } from '../feedback';
import { FURS, type Fur } from '../world/cat';
import { Keeper } from './Keeper';
import { PLAY, useVideo } from '../hooks/useVideo';

const MERCHANT: Fur = { ...FURS[3], hat: 'coins' };

/** The Agora: a shelf of boosts, minded by a cat under a pile of coins. */
function Item({
  icon,
  title,
  duration,
  desc,
  cost,
  affordable,
  activeLabel,
  onBuy,
}: {
  icon: ReactNode;
  title: string;
  duration?: string;
  desc: string;
  cost: number;
  affordable: boolean;
  activeLabel?: string;
  onBuy: () => void;
}) {
  return (
    <div className="flex items-center gap-3 card px-3.5 py-3">
      {icon}
      <div className="min-w-0 flex-1">
        <div className="font-body text-[15px] font-extrabold">
          {title}
          {duration && (
            <span className="ml-1.5 whitespace-nowrap font-mono text-[12px] font-normal text-ink-dim">{duration}</span>
          )}
        </div>
        <div className="font-body text-[12.5px] leading-snug text-ink-dim">{desc}</div>
      </div>
      {activeLabel ? (
        <span className="shrink-0 font-mono text-[12px] uppercase text-ok">{activeLabel}</span>
      ) : (
        <button
          className="btn btn-gold flex shrink-0 items-center gap-1 px-3 pt-1.5 font-display text-[15px]"
          disabled={!affordable}
          onClick={(e) => {
            onBuy();
            fx.upgrade(atEvent(e));
          }}
        >
          <CoinIcon size={16} />
          {formatShort(cost)}
        </button>
      )}
    </div>
  );
}

/** 38px tinted tile that fronts each item. */
function Tile({ tint, border, color, children }: { tint: string; border: string; color: string; children: ReactNode }) {
  return (
    <div
      className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[12px] font-display text-[16px]"
      style={{ background: tint, border: `2.5px solid ${border}`, color }}
    >
      {children}
    </div>
  );
}

export function ShopPanel() {
  const credits = useGame((s) => s.display.credits);
  const shop = useGame((s) => s.display.shop);
  const boosts = useGame((s) => s.display.boosts);
  const dispatch = useGame((s) => s.display.dispatch);
  const claimDailyReward = useGame((s) => s.actions.claimDailyReward);
  const buyShopBoost = useGame((s) => s.actions.buyShopBoost);
  const watchForDaily = useGame((s) => s.actions.watchForDaily);
  const [watching, watch] = useVideo(watchForDaily, fx.claim);

  const dayIdx = shop.canClaimDaily ? shop.streak % 7 : (shop.streak - 1 + 7) % 7;

  return (
    <div className="cascade flex flex-col gap-2.5 px-3 pb-3.5 pt-2">
      <Keeper fur={MERCHANT}>{shop.canClaimDaily ? 'Your tribute’s here. I only sat on it a little.' : 'Everything’s a shortcut. Nothing’s required. That’s the whole pitch.'}</Keeper>
      {/* Daily tribute track (design 5b) */}
      <div className="card p-3.5">
        <div className="flex items-baseline justify-between">
          <span className="font-display text-[18px]">
            Day {shop.streak + (shop.canClaimDaily ? 1 : 0)} tribute
          </span>
          <span className="font-mono text-[12px] text-ink-dim">streak {shop.streak}</span>
        </div>
        <div className="mt-2.5 flex gap-1.5">
          {CONFIG.DAILY_REWARDS.map((r, i) => {
            const claimed = i < dayIdx || (!shop.canClaimDaily && i === dayIdx);
            const today = shop.canClaimDaily && i === dayIdx;
            const last = i === CONFIG.DAILY_REWARDS.length - 1;
            return (
              <div
                key={i}
                className="flex flex-1 flex-col items-center justify-center rounded-lg border-2 font-mono"
                style={{
                  height: today ? 38 : 34,
                  background: today ? 'var(--amber)' : claimed ? 'var(--ok)' : last ? 'var(--terra)' : 'var(--bg-sunk)',
                  borderColor: 'var(--ink)',
                  color: today ? 'var(--ink)' : claimed ? 'var(--ink)' : last ? '#fff6e6' : 'var(--text-dim)',
                }}
              >
                <span className="text-[12px] font-bold leading-none">{claimed && !today ? '✓' : `×${r / CONFIG.DAILY_REWARDS[0]}`}</span>
                <span className="mt-0.5 text-[10px] leading-none opacity-80">{today ? 'Today' : `D${i + 1}`}</span>
              </div>
            );
          })}
        </div>
        {shop.canClaimDaily ? (
          <div className="mt-3 flex flex-col gap-2">
            <button className="btn btn-gold sheen w-full pb-3.5 pt-3 font-display text-[18px]" disabled={watching} onClick={watch}>
              {PLAY}Claim ×{CONFIG.AD_DAILY_MULT}: +{formatShort(shop.nextReward * CONFIG.AD_DAILY_MULT)} CR
            </button>
            <button
              className="btn w-full pb-2.5 pt-2 text-[15px] font-extrabold"
              disabled={watching}
              onClick={(e) => {
                const reward = claimDailyReward();
                if (reward > 0) fx.claim(atEvent(e), `+${formatShort(reward)} CR`);
              }}
            >
              Just claim +{formatShort(shop.nextReward)} CR
            </button>
          </div>
        ) : (
          <p className="mt-2.5 text-center font-body text-[12.5px] text-ink-dim">
            Claimed. The next tribute arrives after midnight (+{formatShort(shop.nextReward)} CR).
          </p>
        )}
        <p className="mt-1.5 text-center font-body text-[12.5px] text-ink-dim">
          Miss a day? The first one’s forgiven.
        </p>
      </div>

      {/* Above the paid boosts on purpose: the free option should not be the
          thing you find only after deciding to spend. */}
      <PatronCard />
      <CurrencyVideoCard />
      <AdBoostRow />
      <PacksCard />
      <Item
        icon={
          <Tile tint="var(--ok)" border="var(--ink)" color="var(--ink)">
            ×2
          </Tile>
        }
        title="Demand Contract"
        duration="15 min"
        desc="Double all power."
        cost={CONFIG.BOOST_POWER_COST}
        affordable={credits >= CONFIG.BOOST_POWER_COST}
        activeLabel={boosts.powerLeft > 0 ? formatTime(boosts.powerLeft) : undefined}
        onBuy={() => buyShopBoost('power')}
      />
      <Item
        icon={
          <Tile tint="var(--cyan)" border="var(--ink)" color="var(--ink)">
            RP
          </Tile>
        }
        title="Crash Program"
        duration="15 min"
        desc="Double all research."
        cost={CONFIG.BOOST_RP_COST}
        affordable={credits >= CONFIG.BOOST_RP_COST}
        activeLabel={boosts.rpLeft > 0 ? formatTime(boosts.rpLeft) : undefined}
        onBuy={() => buyShopBoost('rp')}
      />
      <Item
        icon={
          <span className="shrink-0">
            <BoltIcon size={38} />
          </span>
        }
        title="Spinning Reserve"
        desc="Fill the altar right now. Not sold during a peak, so buy it before one."
        cost={shop.rechargeCost}
        affordable={credits >= shop.rechargeCost && dispatch.charge < 1 && !dispatch.peakActive}
        activeLabel={dispatch.charge >= 1 ? 'full' : dispatch.peakActive ? 'peak' : undefined}
        onBuy={() => buyShopBoost('dispatch')}
      />

      <SocialsCard />

      <div className="mt-1 flex items-center gap-2 font-body text-[12.5px] text-ink-dim">
        <span className="h-1.5 w-1.5 rotate-45" style={{ background: 'var(--amber)' }} />
        Credits come from selling power, trading at the Market and daily visits. They buy speed, never progress.
      </div>
    </div>
  );
}
