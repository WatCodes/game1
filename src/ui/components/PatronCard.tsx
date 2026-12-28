import { useGame } from '../../store/gameStore';
import { adsAvailable } from '../../platform/ads';
import { fx } from '../feedback';
import { CoinIcon, FlaskIcon } from './icons';

/**
 * The Patron's progress (docs/LEGACY.md). It has no button of its own: every
 * finished ad already pays something, and this shows that each one also counts
 * toward a permanent gift. It was easy to miss as a line of small print, so the
 * two gifts are now drawn as things to win, near the top of the Agora.
 */
export function PatronCard() {
  const p = useGame((s) => s.display.patron);
  const done = p.tier >= 2;
  const gifts = [
    { Icon: CoinIcon, name: 'Credits ×2', at: p.tier1 },
    { Icon: FlaskIcon, name: 'Research ×2', at: p.tier2 },
  ];

  return (
    <div className="card p-3.5" style={{ borderColor: 'var(--amber)' }}>
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-[18px]" style={{ color: 'var(--amber)' }}>
          The Patron: ×2 forever
        </h2>
        {!done && <span className="font-mono text-[12px] text-ink-dim">today {p.today}/{p.cap}</span>}
      </div>
      <p className="mt-0.5 font-body text-[12.5px] leading-snug text-ink-dim">
        {done
          ? 'Both gifts are yours for good. Thank you.'
          : p.capReached
            ? 'That’s all that count today. Back tomorrow.'
            : 'Every video you finish, anywhere in the game, counts. You keep these when you ascend.'}
      </p>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        {gifts.map(({ Icon, name, at }) => {
          const won = p.ads >= at;
          return (
            <div key={name} className="well flex flex-col items-center px-2 pb-2 pt-1.5 text-center">
              <Icon size={34} />
              <span className="font-display text-[16px] leading-tight">{name}</span>
              {won ? (
                <span className="mt-1 text-[12.5px] font-extrabold text-ok">Yours forever</span>
              ) : (
                <>
                  <div className="bar bar-slim mt-1.5 w-full"><span style={{ width: `${(p.ads / at) * 100}%` }} /></div>
                  <span className="mt-1 font-mono text-[12px] text-ink-dim">{p.ads}/{at} videos</span>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** In the courtyard until both gifts are won, so nobody has to find the Agora first. */
export function PatronButton({ onOpen }: { onOpen: () => void }) {
  const p = useGame((s) => s.display.patron);
  const started = useGame((s) => s.display.pps > 0);
  if (!adsAvailable() || p.tier >= 2 || !started) return null;
  const goal = p.tier === 0 ? p.tier1 : p.tier2;
  const Icon = p.tier === 0 ? CoinIcon : FlaskIcon;
  return (
    <button
      className="btn badge-in !absolute right-2.5 z-20 flex w-[66px] flex-col items-center px-0 pt-1 [@media(max-height:600px)]:w-[46px]"
      style={{ top: 'calc(var(--hud, 206px) + 8px)' }}
      onClick={() => {
        fx.tap();
        onOpen();
      }}
      aria-label={`The Patron: ${p.ads} of ${goal} videos toward ${p.tier === 0 ? 'Credits' : 'Research'} doubled forever`}
    >
      <span className="relative">
        <Icon size={32} />
        <span className="absolute -right-3 -top-0.5 font-display text-[14px]" style={{ color: 'var(--amber)' }}>×2</span>
      </span>
      <span className="font-mono text-[11.5px] leading-tight">{p.ads}/{goal}</span>
    </button>
  );
}
