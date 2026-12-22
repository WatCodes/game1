import { useEffect, useRef, type ReactNode } from 'react';
import { useGame } from '../../store/gameStore';
import { formatPower } from '../../engine/format';
import { useRolling } from '../motion';
import { bump } from '../fxlayer';

/** Split "1.16 kW" into fixed slots, so a spinning number never shifts sideways. */
function slots(text: string): string {
  const [num, unit = ''] = text.split(' ');
  const cells = [...num].map((c) => (/\d/.test(c) ? `<i>${c}</i>` : `<i class="${c === '.' ? 'dot' : ''}">${c}</i>`)).join('');
  return `${cells}<span class="unit">${unit}/s</span>`;
}

function Badge({ children, tone }: { children: ReactNode; tone: string }) {
  return (
    <span className="badge-in rounded-lg border-2 px-1.5 text-[12px] font-black leading-[18px]" style={{ background: tone, borderColor: 'var(--ink)', color: 'var(--ink)' }}>
      {children}
    </span>
  );
}

/** The number the whole game is about, and how far to the next big jump. */
export function PowerMeter({ tools }: { tools?: ReactNode }) {
  const pps = useGame((s) => s.display.pps);
  const board = useGame((s) => s.display.board);
  const era = useGame((s) => s.display.era);
  const kardashevLabel = useGame((s) => s.display.kardashevLabel);
  const runPower = useGame((s) => s.display.runPower);
  const nextGlobalAt = useGame((s) => s.display.nextGlobalAt);
  const surgeLeft = useGame((s) => s.display.boosts.surgeLeft);
  const powerBoostLeft = useGame((s) => s.display.boosts.powerLeft);

  const readout = useRef<HTMLDivElement>(null);
  const first = useRef(slots(formatPower(pps)));
  const shown = useRef('');
  useRolling(pps, (n) => {
    const html = slots(formatPower(n));
    if (html === shown.current || !readout.current) return;
    shown.current = html;
    readout.current.innerHTML = html; // digits and unit only, from our own formatter
  });
  // A real jump — a purchase, a milestone — makes the number itself jump.
  const prev = useRef(pps);
  useEffect(() => {
    if (prev.current > 0 && pps > prev.current * 1.02) bump(readout.current, 1.07);
    prev.current = pps;
  }, [pps]);

  // Log-scale progress toward the next ×1.6 grid milestone (thresholds are
  // ×1000 apart, so a linear ratio would sit at zero forever).
  const prevAt = nextGlobalAt / 1000;
  const frac = runPower <= prevAt ? 0 : Math.min(1, Math.log(runPower / prevAt) / Math.log(1000));

  return (
    <div className="px-3.5 pt-2">
      <div className="flex h-8 items-center gap-2">
        <span className="truncate font-display text-[17px]" style={{ color: 'var(--terra)' }}>
          {era}
        </span>
        {kardashevLabel && <Badge tone="var(--violet)">{kardashevLabel}</Badge>}
        <span className="flex-1" />
        {tools}
      </div>

      <div className="mt-0.5 flex items-end gap-2">
        <div ref={readout} className="readout origin-left text-[42px]" aria-live="off" dangerouslySetInnerHTML={{ __html: first.current }} />
        <div className="flex flex-1 flex-wrap justify-end gap-1 pb-1">
          {board.browned && <Badge tone="var(--danger)">Brownout −{board.brownoutPct}%</Badge>}
          {surgeLeft > 0 && <Badge tone="var(--amber)">Surge ×1.5</Badge>}
          {powerBoostLeft > 0 && <Badge tone="var(--ok)">×2</Badge>}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <div className="bar flex-1" role="progressbar" aria-valuenow={Math.round(frac * 100)} aria-label="Progress to next grid milestone">
          <span style={{ width: `${Math.max(3, frac * 100)}%` }} />
        </div>
        <span className="shrink-0 text-[12px] font-extrabold text-ink-dim">
          <span className="text-volt">×1.6</span> at {formatPower(nextGlobalAt)}
        </span>
      </div>
    </div>
  );
}
