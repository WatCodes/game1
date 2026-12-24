import { useCallback, useState } from 'react';
import { useGame } from '../../store/gameStore';
import { getTier } from '../../content/tiers';
import { WARDROBE } from '../../content/wardrobe';
import { formatShort } from '../../engine/format';
import { atEvent, fx } from '../feedback';
import { CALM, catFront, WALTER_FUR, type Fur } from '../world/cat';
import type { HatId } from '../world/hats';
import type { C2D } from '../world/ink';
import { colony, type CatBio } from '../world/roster';
import { Sprite } from './Sprite';

/** A cat's head and shoulders in a tile. Unmet cats are a shape and a name to come. */
function Face({ fur, met, size = 66 }: { fur: Fur; met: boolean; size?: number }) {
  const paint = useCallback(
    (ctx: C2D, t: number) => {
      // The tall ones (star hat, halo) need the headroom; bare heads fill the tile.
      const k = fur.hat === 'wizard' || fur.hat === 'halo' || fur.hat === 'topper' ? 0.86 : 1;
      ctx.translate(0, 14 * (size / 66) * k);
      ctx.scale((size / 74) * k, (size / 74) * k);
      catFront(ctx, fur, { t: met ? t : 1, face: { ...CALM, blink: met && t % 3.6 < 0.15 ? 1 : 0 } });
    },
    [fur, met, size],
  );
  return (
    <div style={{ filter: met ? undefined : 'brightness(0) opacity(.45)' }}>
      <Sprite paint={paint} width={size} height={size} />
    </div>
  );
}

function Walter({ fur }: { fur: Fur }) {
  const paint = useCallback(
    (ctx: C2D, t: number) => {
      ctx.translate(0, -12);
      ctx.scale(1.5, 1.5);
      catFront(ctx, fur, { t, face: { ...CALM, blink: t % 3.6 < 0.15 ? 1 : 0, lookX: Math.sin(t * 0.5) > 0.6 ? 0.9 : 0 } });
    },
    [fur],
  );
  return <Sprite paint={paint} width={140} height={170} />;
}

/**
 * The Colony: Walter and his hats, then every cat who has ever run a source.
 * Nothing here changes a number. It's for the players who came for the cats.
 */
export function ColonyPanel() {
  const tier = useGame((s) => s.display.tier);
  const sources = useGame((s) => s.display.sources);
  const achievements = useGame((s) => s.display.achievements);
  const hat = useGame((s) => s.display.hat);
  const counts = useGame((s) => s.display.counts);
  const wearHat = useGame((s) => s.actions.wearHat);
  const [picked, setPicked] = useState<string | null>(null);

  const cats = colony(tier, (id) => sources.find((s) => s.id === id)?.owned ?? 0);
  const met = cats.filter((c) => c.met).length;
  const ages = [...new Set(cats.slice(1).map((c) => c.cat.tier))];
  const walterFur: Fur = hat ? { ...WALTER_FUR, hat: hat as HatId } : WALTER_FUR;
  const earned = (record: string) => achievements.some((a) => a.id === record && a.earned);
  const wearing = WARDROBE.find((h) => h.id === hat);

  return (
    <div className="cascade flex flex-col gap-3 p-3">
      <div className="card overflow-hidden">
        <div className="flex items-end gap-1 px-3 pt-2" style={{ background: 'linear-gradient(#3f7fd8, #8fd0f5)' }}>
          <Walter fur={walterFur} />
          <div className="min-w-0 flex-1 self-center pb-2" style={{ color: 'var(--ink)' }}>
            <h2 className="font-display text-[26px] leading-none">Walter</h2>
            <p className="mt-1.5 text-[13.5px] font-extrabold leading-snug">Has seen lightning before. Was not impressed then either.</p>
            <p className="mt-1.5 text-[12.5px] font-extrabold leading-snug opacity-75">{wearing ? `Wearing: ${wearing.name}` : 'Wearing: nothing. He’s a cat.'}</p>
          </div>
        </div>
        <div className="border-t-[2.5px] border-[var(--ink)] p-2.5">
          <div className="grid grid-cols-4 gap-1.5">
            <HatTile label="None" on={!hat} earned onPick={() => wearHat(null)}>
              <Face fur={WALTER_FUR} met size={56} />
            </HatTile>
            {WARDROBE.map((h) => {
              const has = earned(h.record);
              const record = achievements.find((a) => a.id === h.record);
              return (
                <HatTile key={h.id} label={h.name} hint={record?.desc} on={hat === h.id} earned={has} onPick={() => wearHat(h.id)}>
                  <Face fur={{ ...WALTER_FUR, hat: h.id as HatId }} met={has} size={56} />
                </HatTile>
              );
            })}
          </div>
          <p className="mt-2 text-center text-[12.5px] text-ink-dim">Records earn hats. Tap one to see how.</p>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5 text-center">
        {([['Pets', counts.boops], ['Bolts', counts.strikes], ['Mice', counts.sparks], ['Dinners', counts.meals]] as const).map(([label, n]) => (
          <div key={label} className="well py-1.5">
            <div className="font-display text-[18px] leading-none text-volt">{formatShort(n)}</div>
            <div className="mt-1 text-[11.5px] leading-none text-ink-dim">{label}</div>
          </div>
        ))}
      </div>

      <div className="card p-3">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-[20px]">The colony</h3>
          <span className="font-display text-[14px] text-ink-dim">
            {met}/{cats.length} met
          </span>
        </div>
        {ages.map((age) => {
          const crew = cats.slice(1).filter((c) => c.cat.tier === age);
          const open = crew.find((c) => c.cat.id === picked && c.met)?.cat;
          return (
            <div key={age} className="mt-3">
              <div className="font-display text-[14px]" style={{ color: 'var(--terra)' }}>
                {getTier(age).era}
              </div>
              <div className="mt-1 grid grid-cols-4 gap-1.5">
                {crew.map(({ cat, met: known }) => (
                  <CatTile key={cat.id} cat={cat} met={known} on={picked === cat.id} onPick={() => setPicked((p) => (p === cat.id ? null : cat.id))} />
                ))}
              </div>
              {open && (
                <div key={open.id} className="badge-in well mt-1.5 px-3 py-2">
                  <div className="text-[14px] font-extrabold">
                    {open.name} <span className="text-ink-dim">· {open.job}</span>
                  </div>
                  <p className="mt-0.5 text-[13.5px] leading-snug text-ink-dim">{open.bio}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CatTile({ cat, met, on, onPick }: { cat: CatBio; met: boolean; on: boolean; onPick: () => void }) {
  return (
    <button
      className="btn flex flex-col items-center overflow-hidden px-0 pt-1"
      style={on ? { background: '#3f66bd' } : undefined}
      onClick={() => {
        if (!met) return fx.deny();
        fx.boop();
        onPick();
      }}
      aria-expanded={on}
      aria-label={met ? `${cat.name}, ${cat.job}` : 'A cat you haven’t met yet'}
    >
      <Face fur={cat.fur} met={met} />
      <span className="w-full truncate border-t-2 border-[var(--ink)] bg-[var(--bg-sunk)] pb-1 pt-0.5 font-display text-[12.5px]">{met ? cat.name : '???'}</span>
    </button>
  );
}

function HatTile({ label, hint, on, earned, onPick, children }: { label: string; hint?: string; on: boolean; earned: boolean; onPick: () => void; children: React.ReactNode }) {
  const [ask, setAsk] = useState(false);
  return (
    <button
      className={`btn relative flex flex-col items-center overflow-hidden px-0 pt-1 ${on ? 'btn-gold' : ''}`}
      onClick={(e) => {
        if (earned) {
          onPick();
          fx.dress(atEvent(e));
        } else {
          setAsk((v) => !v);
          fx.deny();
        }
      }}
      aria-pressed={on}
      aria-label={earned ? `Wear ${label}` : `${label}, locked: ${hint}`}
    >
      {ask && !earned ? <span className="flex h-[62px] items-center px-0.5 text-[10.5px] font-extrabold leading-tight">{hint}</span> : <span className="flex h-[62px] items-end">{children}</span>}
      <span className="mt-0.5 w-full truncate text-[clamp(9.5px,2.6vw,11.5px)] tracking-tight font-extrabold leading-tight">{label}</span>
    </button>
  );
}
