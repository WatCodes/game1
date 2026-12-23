import { useGame } from '../../store/gameStore';
import { formatTime } from '../../engine/format';

function LaunchWindowCard({ active, timeLeft, nextIn, surchargePct }: { active: boolean; timeLeft: number; nextIn: number; surchargePct: number }) {
  return (
    <div className={"card px-3 py-2.5"}>
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[16px]">Launch Window</span>
        <span className={`font-mono text-[13px] ${active ? 'text-ok' : 'text-ink-dim'}`}>
          {active ? `Open for ${formatTime(timeLeft)}` : `Opens in ${formatTime(nextIn)}`}
        </span>
      </div>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-dim">
        {active
          ? 'Cleared for launch. Generators are at their normal price.'
          : `Off schedule, generators cost ${surchargePct}% more. Wait for the rocket.`}
      </p>
    </div>
  );
}

function AccretionCard({
  feedRate,
  heat,
  outputBonusPct,
  upkeepPenaltyPct,
}: {
  feedRate: number;
  heat: number;
  outputBonusPct: number;
  upkeepPenaltyPct: number;
}) {
  const setAccretionFeedRate = useGame((s) => s.actions.setAccretionFeedRate);
  return (
    <div className="card px-3 py-2.5">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[16px]">Accretion Disk</span>
        <span className="font-mono text-[13px]">
          <span className="text-volt">+{outputBonusPct}%</span> out ·{' '}
          <span className="text-danger">+{upkeepPenaltyPct}%</span> upkeep
        </span>
      </div>
      <label className="mt-2 block text-[12px] text-ink-dim" htmlFor="feed-rate">
        Feed rate <span className="font-mono text-current">{Math.round(feedRate * 100)}%</span>
      </label>
      <input
        id="feed-rate"
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(feedRate * 100)}
        onChange={(e) => setAccretionFeedRate(Number(e.target.value) / 100)}
        className="mt-1 w-full accent-[var(--amber)]"
      />
      <div className="milestone-strip mt-2" aria-hidden>
        <span style={{ width: `${heat * 100}%`, background: heat > 0.85 ? 'var(--amber)' : undefined }} />
      </div>
      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-dim">
        Feed it more for more power and more upkeep. When it’s hot enough it flares, and the flare is free.
      </p>
    </div>
  );
}

function RelayCard({ allocation, powerPenaltyPct, rpBonusPct }: { allocation: number; powerPenaltyPct: number; rpBonusPct: number }) {
  const setRelayAllocation = useGame((s) => s.actions.setRelayAllocation);
  return (
    <div className="card px-3 py-2.5">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[16px]">Relay Routing</span>
        <span className="font-mono text-[13px]">
          <span className="text-danger">{powerPenaltyPct ? '−' : ''}{powerPenaltyPct}%</span> power ·{' '}
          <span className="text-current">{rpBonusPct ? '+' : ''}{rpBonusPct}%</span> RP
        </span>
      </div>
      <label className="mt-2 block text-[12px] text-ink-dim" htmlFor="relay-alloc">
        Relays on research <span className="font-mono text-current">{Math.round(allocation * 100)}%</span>
      </label>
      <input
        id="relay-alloc"
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(allocation * 100)}
        onChange={(e) => setRelayAllocation(Number(e.target.value) / 100)}
        className="mt-1 w-full accent-[var(--cyan)]"
      />
      <p className="mt-1.5 text-[12px] leading-relaxed text-ink-dim">
        Point the relays at the Lab: less power, more research.
      </p>
    </div>
  );
}

/** One small mechanical twist per tier (T3/T5/T6) so late tiers aren't a reskin. */
export function TierTwistPanel() {
  const twist = useGame((s) => s.display.tierTwist);
  if (twist.kind === 'none') return null;
  if (twist.kind === 'launchWindow') return <LaunchWindowCard {...twist} />;
  if (twist.kind === 'accretion') return <AccretionCard {...twist} />;
  return <RelayCard {...twist} />;
}
