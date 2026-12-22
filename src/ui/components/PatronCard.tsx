import { useGame } from '../../store/gameStore';

/**
 * The Patron's progress (docs/LEGACY.md). It has no button of its own: every
 * finished ad already pays something (a boost, the away bonus), and this only
 * shows that each one also counts toward a permanent gift.
 */
export function PatronCard() {
  const p = useGame((s) => s.display.patron);
  const goal = p.tier === 0 ? p.tier1 : p.tier2;
  const done = p.tier >= 2;

  return (
    <div
      className="card px-3.5 py-3"
    >
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[17px]" style={{ color: 'var(--amber)' }}>
          The Patron
        </span>
        {!done && (
          <span className="font-mono text-[12px] text-ink-dim">
            today {p.today}/{p.cap}
          </span>
        )}
      </div>
      <div className="mt-1 font-body text-[12.5px] leading-snug text-ink-dim">
        {done
          ? 'Both gifts earned: Credits ×2 and Research ×2, forever. Thank you.'
          : p.tier === 1
            ? `Credits ×2 forever — earned. ${p.tier2 - p.ads} more ads for Research ×2 forever.`
            : `Finish ${p.tier1} ads for Credits ×2 forever, then ${p.tier2} for Research ×2. Survives ascending.`}
      </div>
      {!done && (
        <div className="bar bar-slim mt-2">
          <span style={{ width: `${Math.min(100, (p.ads / goal) * 100)}%` }} />
        </div>
      )}
      {!done && (
        <div className="mt-1 font-mono text-[12px] text-ink-dim">
          {p.ads}/{goal} ads{p.capReached ? ' · today’s count is full — come back tomorrow' : ''}
        </div>
      )}
    </div>
  );
}
