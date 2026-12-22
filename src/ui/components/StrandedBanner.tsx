import { useGame } from '../../store/gameStore';

/**
 * "Your grid is full" — the fix for the quietest failure in the game.
 *
 * When generation outruns the transmission cap, the headline W/s simply stops
 * moving. Nothing is broken, nothing is red, and every generator you buy is
 * wasted — a simulation of a low-attention player showed them stuck for ten
 * minutes with 60% of their output stranded, because the remedy lives inside a
 * *collapsed bottom sheet*, below the source list. The objective line names it,
 * but one small line is easy to miss when the big number looks fine.
 *
 * So this states the problem in the player's own terms (how much is being
 * thrown away) and is itself the way in — tapping it opens the sheet where the
 * Transmission lanes are. It only appears once Transmission is unlocked, since
 * before that the player has no way to act on it.
 */
export function StrandedBanner({ onOpen }: { onOpen: () => void }) {
  const grid = useGame((s) => s.display.grid);
  const unlocked = useGame((s) => s.display.unlocks.transmission);

  if (!unlocked || grid.binding !== 'transmission') return null;

  // How much of what you make never reaches the grid.
  const strandedPct = Math.round((1 - grid.cap / grid.generation) * 100);
  // Below ~5% this is just the normal overshoot you live with between upgrades —
  // "the pressure is the game". Nagging at 2% would train players to ignore it.
  if (strandedPct < 5) return null;

  return (
    <button
      className="pointer-events-auto btn btn-terra mx-3 mb-2 flex w-[calc(100%-1.5rem)] items-center gap-2.5 px-3 pt-1.5 text-left"
      onClick={onOpen}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[14px]">
          Grid full · {strandedPct}% wasted
        </span>
        <span className="mt-0.5 block text-[12px] leading-snug">
          Your lines can’t carry any more. Upgrade Transmission.
        </span>
      </span>
      <span className="shrink-0 font-display text-[14px]">
        Fix ›
      </span>
    </button>
  );
}
