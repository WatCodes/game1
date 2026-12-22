import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../store/gameStore';
import { formatPower, formatShort, formatTime } from '../../engine/format';
import { adsAvailable } from '../../platform/ads';
import { FURS } from '../world/cat';
import { furFor } from '../world/roster';
import { CatPortrait } from './CatPortrait';
import { atEvent, fx } from '../feedback';

/**
 * "While you were away" (design 6b) — the return moment. The cats kept the grid
 * humming; the earnings are tallied on a marble slab with a warm one-tap
 * collect. One cat stands watch, the other slept on the ledger.
 *
 * The ×2 path is the product's away-earning ad hook (Wyatt's brief) and stays
 * front-and-centre: watching doubles the take, and a plain Collect ×1 is always
 * there so an ad failure can never gate progress.
 */

export function OfflineModal() {
  const offline = useGame((s) => s.offline);
  const sources = useGame((s) => s.display.sources);
  const dismissOffline = useGame((s) => s.actions.dismissOffline);
  const claimOfflineDouble = useGame((s) => s.actions.claimOfflineDouble);
  const doubleRef = useRef<HTMLButtonElement>(null);
  // The ad is async; block re-entry so a double-tap can't fire two of them.
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    if (!offline) return;
    doubleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissOffline();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [offline, dismissOffline]);

  if (!offline) return null;

  // Whoever was actually on shift.
  const crew = sources.flatMap((s, i) => (s.owned > 0 ? [furFor(s.id, i)] : []));
  const earnedCredits = offline.creditsGained > 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-6"
      style={{ background: 'rgba(8,13,34,.74)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-modal-title"
    >
      <div
        className="w-full max-w-sm cine-item overflow-hidden rounded-[24px] border-[2.5px]"
        style={{ background: 'var(--bg-panel)', borderColor: 'var(--ink)', boxShadow: '0 6px 0 var(--ink)' }}
      >
        {/* --- masthead --- */}
        <div className="px-5 pb-1 pt-6 text-center">
          <div className="font-mono text-[12px] font-semibold text-current">
            Away {formatTime(offline.seconds)}
          </div>
          <h2 id="offline-modal-title" className="mt-2 font-display text-[26px] leading-tight">
            The Cats Kept Watch
          </h2>
          <p className="mt-1.5 font-body text-[13.5px] leading-snug text-ink-dim">
            The grid never slept. Neither did they — mostly.
          </p>
        </div>

        {/* --- one on watch, one asleep on the ledger --- */}
        <div className="mt-1 flex items-end justify-center gap-3">
          <CatPortrait fur={crew[0] ?? FURS[1]} width={96} height={96} scale={1.15} />
          <CatPortrait fur={crew[1] ?? FURS[0]} pose="loaf" width={96} height={70} scale={1.15} />
        </div>

        {/* --- the tally --- */}
        <div className="card mx-[18px] mt-1 overflow-hidden">
          <TallyRow label="Power generated" value={formatPower(offline.powerGained)} />
          <TallyRow
            label="Credits earned"
            value={`+${formatShort(Math.floor(offline.creditsGained))} CR`}
            tone="gold"
            last={offline.rpGained < 1 && offline.projectGained <= 0}
          />
          {offline.rpGained >= 1 && (
            <TallyRow
              label="Research banked"
              value={`+${formatShort(Math.floor(offline.rpGained))} RP`}
              tone="blue"
              last={offline.projectGained <= 0}
            />
          )}
          {offline.projectGained > 0 && (
            <TallyRow label="Into construction" value={`+${formatPower(offline.projectGained)}`} tone="blue" last />
          )}
        </div>

        {/* --- collect --- */}
        <div className="px-[18px] pb-5 pt-4">
          {earnedCredits ? (
            <>
              <button
                ref={doubleRef}
                className="btn btn-gold sheen flex w-full items-center justify-center gap-2 px-4 pt-3 pb-3.5 font-display text-[17px]"
                disabled={claiming}
                onClick={async () => {
                  if (claiming) return;
                  setClaiming(true);
                  try {
                    await claimOfflineDouble();
                  } finally {
                    setClaiming(false);
                  }
                }}
              >
                {claiming ? (
                  'LOADING…'
                ) : (
                  <>
                    ▶ {adsAvailable() ? 'WATCH & COLLECT' : 'COLLECT'} ×2
                    <span className="font-mono font-semibold opacity-80">
                      +{formatShort(Math.floor(offline.creditsGained * 2))} CR
                    </span>
                  </>
                )}
              </button>
              <button
                className="btn mt-2.5 w-full pt-2 pb-2.5 text-[14px]"
                disabled={claiming}
                onClick={(e) => {
                  fx.claim(atEvent(e));
                  dismissOffline();
                }}
              >
                Collect ×1 and return
              </button>
            </>
          ) : (
            <button
              ref={doubleRef}
              className="btn btn-gold sheen flex w-full items-center justify-center gap-2 px-4 pt-3 pb-3.5 font-display text-[17px]"
              onClick={dismissOffline}
            >
              COLLECT
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function TallyRow({
  label,
  value,
  tone = 'ink',
  last = false,
}: {
  label: string;
  value: string;
  tone?: 'ink' | 'gold' | 'blue';
  last?: boolean;
}) {
  const color = tone === 'gold' ? 'text-volt' : tone === 'blue' ? 'text-current' : 'text-ink';
  return (
    <div className={`flex items-center justify-between px-3.5 py-2.5 ${last ? '' : 'border-b-2 border-[var(--ink)]'}`}>
      <span className="text-[14px] text-ink-dim">{label}</span>
      <span className={`font-display text-[16px] ${color}`}>{value}</span>
    </div>
  );
}
