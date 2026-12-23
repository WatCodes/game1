import { useState } from 'react';
import { useGame } from '../../store/gameStore';
import { formatPower, formatShort, formatUnit } from '../../engine/format';
import { CONFIG } from '../../content/config';
import { atEvent, fx } from '../feedback';
import { CoinIcon } from './icons';

// Plain-language effect per lane — shown on the button (no hover on mobile).
const LANE_EFFECT: Record<'v' | 'a' | 'r', string> = { v: '+Cap −Loss', a: '+Cap', r: '−Loss' };


/**
 * The delivery bottleneck (Egg Inc's "which number is red"): generation must
 * fit through the V×A transmission cap and survive line losses.
 */
export function GridPanel() {
  const grid = useGame((s) => s.display.grid);
  const pps = useGame((s) => s.display.pps);
  const buyGridLane = useGame((s) => s.actions.buyGridLane);
  const [showHelp, setShowHelp] = useState(false);
  const [unfolded, setUnfolded] = useState(false);

  const congested = grid.binding === 'transmission';
  const lossy = grid.lossFrac > CONFIG.GRID_LOSS_WARN_FRAC;
  // Folded while healthy, so the buy buttons stay in reach; a problem opens it.
  const open = unfolded || congested || lossy;
  const capPct = Math.min(100, (grid.generation / grid.cap) * 100);

  /**
   * Which lane actually fixes the problem you have *right now*.
   *
   * The panel used to flag v and a whenever the grid was congested and never
   * flagged anything for loss — `r` was explicitly excluded — so a player
   * staring at a red loss figure got no signal about which button addressed it.
   * That is the gap this closes: playtesters could see loss was bad and could
   * not tell what to buy.
   *
   *   v — raises the cap *and* cuts loss, so it is the answer to either problem
   *   a — raises the cap only
   *   r — cuts loss only
   *
   * Nothing is flagged when the grid is healthy. A panel that always recommends
   * something is a panel nobody reads.
   */
  const fixes = (lane: 'v' | 'a' | 'r'): boolean =>
    (congested && (lane === 'v' || lane === 'a')) || (lossy && (lane === 'v' || lane === 'r'));

  if (!open) {
    return (
      <button className="card flex w-full items-center gap-2.5 px-3 py-2 text-left" onClick={() => setUnfolded(true)} aria-expanded={false}>
        <span className="font-display text-[16px]">Transmission</span>
        <span className="bar bar-slim flex-1" aria-hidden>
          <span style={{ width: `${capPct}%`, background: 'var(--ok)' }} />
        </span>
        <span className="text-[12.5px] font-extrabold text-ink-dim">
          loss <span className="text-ok">{(grid.lossFrac * 100).toFixed(1)}%</span> ▸
        </span>
      </button>
    );
  }

  return (
    <div className="card px-3 py-2.5">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[16px]">
          Transmission
          <button
            className="btn ml-1.5 !rounded-full px-1.5 text-[12px]"
            onClick={() => setShowHelp((v) => !v)}
            aria-label="How transmission works"
          >
            ?
          </button>
        </span>
        <span className="font-mono text-[13px]">
          <span className="text-current">{formatUnit(grid.volts, 'V')}</span>
          <span className="text-ink-dim"> · </span>
          <span className="text-current">{formatUnit(grid.amps, 'A')}</span>
          <span className="text-ink-dim"> · loss </span>
          <span className={lossy ? 'text-danger' : 'text-ok'}>{(grid.lossFrac * 100).toFixed(1)}%</span>
        </span>
      </div>

      {showHelp && (
        <p className="mt-1.5 rounded bg-raised/60 px-2 py-1.5 text-[12px] leading-relaxed text-ink-dim">
          Your grid carries <span className="text-current">Volts × Amps</span>. Anything above that cap is stranded, and
          the lines waste a slice of the rest. A flagged lane below is the fix for whichever is hurting you now.
        </p>
      )}

      {/* load bar: generation vs carrying capacity */}
      <div className="milestone-strip mt-2" aria-hidden>
        <span style={{ width: `${capPct}%`, background: congested ? 'var(--danger)' : 'var(--ok)' }} />
      </div>
      <div className="mt-1 flex justify-between gap-2 whitespace-nowrap font-mono text-[12px]">
        <span className="text-ink-dim">
          gen <span className="text-ink">{formatPower(grid.generation)}</span>/s → delivered{' '}
          <span className="text-volt">{formatPower(pps)}</span>/s
        </span>
        {/* Loss had no status line at all, so a player losing 20% of their
            output saw a healthy-looking cap reading and no reason to act. */}
        <span className={congested || lossy ? 'text-volt' : 'text-ink-dim'}>
          {congested
            ? 'Lines are full'
            : lossy
              ? 'Lines are leaking'
              : `cap ${formatPower(grid.cap)}/s`}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {grid.lanes.map((l) => {
          const urgent = fixes(l.lane);
          return (
            <button
              key={l.lane}
              className={`btn flex min-w-0 flex-col items-center px-1.5 pt-2 text-center ${urgent ? 'btn-gold' : 'btn-blue'}`}
              disabled={!l.affordable}
              onClick={(e) => {
                buyGridLane(l.lane);
                fx.upgrade(atEvent(e), LANE_EFFECT[l.lane]);
              }}
            >
              <span className="font-display text-[14.5px] leading-none">{LANE_EFFECT[l.lane]}</span>
              <span className="mt-1 w-full truncate text-[10.5px] font-extrabold leading-tight opacity-75">
                {l.name} {l.level}
              </span>
              <span className="mt-1 flex items-center gap-0.5 text-[12px] font-black leading-none">
                <CoinIcon size={13} />
                {formatShort(l.cost)}
              </span>
              {urgent && <span className="sr-only"> — recommended fix</span>}
            </button>
          );
        })}
      </div>
      {!congested && !lossy && (
        <button className="mt-1 w-full py-1 text-center text-[12.5px] text-current" onClick={() => setUnfolded(false)} aria-expanded>
          Fold away
        </button>
      )}
    </div>
  );
}
