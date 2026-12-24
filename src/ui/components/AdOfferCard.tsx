import { useCallback, useEffect, useRef, useState } from 'react';
import { BoltIcon, CoinIcon, FlaskIcon } from './icons';
import { useGame } from '../../store/gameStore';
import { adsAvailable } from '../../platform/ads';
import { CONFIG } from '../../content/config';
import { formatShort } from '../../engine/format';
import type { AdOfferKind } from '../../engine/types';
import { atEvent, fx } from '../feedback';
import { CALM, catFront, FURS, type Fur } from '../world/cat';
import type { C2D } from '../world/ink';
import { Sprite } from './Sprite';

const HERMES: Fur = { ...FURS[1], hat: 'winged' };
const boostMinutes = Math.round(CONFIG.BOOST_SECONDS / 60);
const crateMinutes = Math.round(CONFIG.AD_CRATE_SECONDS / 60);

const PITCH: Record<AdOfferKind, { says: string; Icon: typeof CoinIcon; prize: (amount: number) => string; detail: string }> = {
  credits: { says: 'Fell off a chariot. Yours, if you like.', Icon: CoinIcon, prize: (n) => `+${formatShort(n)} Credits`, detail: `${crateMinutes} minutes of your power, already sold` },
  research: { says: 'Found some notes. I can’t read.', Icon: FlaskIcon, prize: (n) => `+${formatShort(n)} Research`, detail: `${crateMinutes} minutes of Lab work, already done` },
  spark: { says: 'Dropped this. Did you want more of it?', Icon: CoinIcon, prize: (n) => `+${formatShort(n)} Credits`, detail: `Makes that golden mouse worth ×${CONFIG.AD_SPARK_MULT}` },
  power: { says: 'Borrowed some lightning. Be quick.', Icon: BoltIcon, prize: () => `×${CONFIG.BOOST_MULT} power`, detail: `For ${boostMinutes} minutes` },
  rp: { says: 'Everyone in the Lab woke up at once.', Icon: FlaskIcon, prize: () => `×${CONFIG.BOOST_MULT} research`, detail: `For ${boostMinutes} minutes` },
};

/** A tap meant for whatever was here a moment ago must not start an ad. */
const GUARD_MS = 600;

/**
 * Hermes drops by with something for the price of a video.
 *
 * An offer, not an interruption, and the listing says so ("no ads you didn't
 * ask for"):
 *
 *   - It is **not** a modal. The courtyard keeps running and stays playable
 *     around it, and it says exactly what the video pays before you choose.
 *   - "No thanks" is a real button, and it costs nothing.
 *   - It leaves by itself if ignored (`AD_OFFER_LIFETIME_SECONDS`).
 *   - It waits while a sheet is open (`hold`): landing on the buy buttons in the
 *     middle of a spree would collect taps nobody meant, which AdMob forbids.
 */
export function AdOfferCard({ hold }: { hold: boolean }) {
  const offer = useGame((s) => s.display.ads.offer);
  const amount = useGame((s) => s.display.ads.amount);
  const patron = useGame((s) => s.display.patron);
  const acceptAdOffer = useGame((s) => s.actions.acceptAdOffer);
  const dismissAdOffer = useGame((s) => s.actions.dismissAdOffer);
  const [busy, setBusy] = useState(false);
  const shownAt = useRef(0);
  const visible = !!offer && !hold;

  useEffect(() => {
    if (!visible) return;
    shownAt.current = performance.now();
    fx.squeak();
  }, [visible]);

  const paint = useCallback((ctx: C2D, t: number) => {
    // He never quite lands.
    ctx.translate(0, -6 - Math.sin(t * 3) * 3);
    ctx.scale(1.12, 1.12);
    catFront(ctx, HERMES, { t, face: { ...CALM, blink: t % 3.7 < 0.14 ? 1 : 0 } });
  }, []);

  if (!visible) return null;

  const { says, Icon, prize, detail } = PITCH[offer];
  const ready = () => performance.now() - shownAt.current > GUARD_MS;

  const accept = async (e: React.MouseEvent) => {
    if (busy || !ready()) return;
    const at = atEvent(e);
    setBusy(true);
    try {
      // Coins fly to the Credits counter, so only Credits get them.
      if (await acceptAdOffer()) (offer === 'credits' || offer === 'spark' ? fx.claim : fx.upgrade)(at);
    } finally {
      setBusy(false);
    }
  };

  return (
    // pointer-events-none on the positioner, auto on the card: taps anywhere
    // else still reach the game underneath.
    <div className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--dock-h)+env(safe-area-inset-bottom,0px)+12px)] z-30 flex justify-center px-3">
      <div className="card toast-enter pointer-events-auto w-full max-w-md p-3" role="status">
        <div className="flex items-end gap-3">
          <Sprite paint={paint} width={96} height={108} className="-ml-1 -mr-2 -mt-8 shrink-0" />
          <div className="min-w-0 flex-1 pb-1">
            <div className="text-[13px] font-extrabold leading-snug text-ink-dim">{says}</div>
            <div className="mt-1 flex items-center gap-1.5">
              <Icon size={26} />
              <span className="min-w-0 font-display text-[21px] leading-tight" style={{ color: 'var(--amber)' }}>
                {prize(amount)}
              </span>
            </div>
            <div className="mt-0.5 text-[13px] font-extrabold leading-snug">{detail}</div>
          </div>
        </div>
        <div className="mt-2.5 flex gap-2">
          <button
            className="btn shrink-0 px-4 pb-2.5 pt-2 text-[14px] font-extrabold"
            onClick={() => {
              if (!ready()) return;
              fx.tap();
              dismissAdOffer();
            }}
          >
            No thanks
          </button>
          <button className="btn btn-gold flex-1 pb-2.5 pt-2 font-display text-[17px]" disabled={busy} onClick={(e) => void accept(e)}>
            {adsAvailable() ? '▶ Watch a video' : 'Take it'}
          </button>
        </div>
        {adsAvailable() && patron.tier < 2 && !patron.capReached && (
          <div className="mt-2 text-center text-[12px] font-extrabold text-ink-dim">
            Counts toward the Patron’s gift: {patron.ads}/{patron.tier === 0 ? patron.tier1 : patron.tier2}
          </div>
        )}
      </div>
    </div>
  );
}
