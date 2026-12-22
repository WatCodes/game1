import { useGame, type DevCheat } from '../../store/gameStore';

/**
 * Dev tools: `npm run dev` only.
 *
 * There used to be an `|| ?dev` escape hatch here, which meant the shipped web
 * build and the App Store binary both handed out free Credits, KP and tier
 * skips to anyone who guessed a five-character URL suffix. An idle game is
 * *only* its progression curve — a public skip button doesn't cheapen the game
 * for one player, it makes reviews and retention data meaningless.
 *
 * Keeping this a bare `import.meta.env.DEV` also earns something the runtime
 * check never could: Vite substitutes it with `false` at build time, so the
 * panel and its cheat table are dead code that never reach the bundle at all.
 * Not shipped and hidden — not shipped.
 */
export const DEV_MODE = import.meta.env.DEV;

const CHEATS: [DevCheat, string][] = [
  ['power', '+1h power'],
  ['rp', '+1000 RP'],
  ['credits', '+1000 CR'],
  ['kp', '+25 KP'],
  ['mega', 'Finish project'],
  ['dispatch', 'Fill dispatch'],
  ['peak', 'Trigger peak'],
  ['spike', 'Demand spike (Market)'],
  ['slump', 'Demand slump (Market)'],
  ['warp', 'Warp +1h'],
  ['window', 'Open launch window (T3)'],
  ['flare', 'Trigger flare (T5)'],
  ['nextTier', 'Force-ascend to next tier'],
];

export function CheatPanel() {
  const devCheat = useGame((s) => s.actions.devCheat);
  if (!DEV_MODE) return null;

  return (
    <div className="card p-3">
      <h3 className="text-[13px] text-danger/80">Dev console</h3>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {CHEATS.map(([kind, label]) => (
          <button
            key={kind}
            className="btn px-2 pt-1.5 text-[13px]"
            onClick={() => devCheat(kind)}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[12px] text-ink-dim">Hidden in production unless the URL has ?dev.</p>
    </div>
  );
}
