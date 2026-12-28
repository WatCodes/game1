import { useGame } from '../../store/gameStore';
import { SourceRow } from './SourceRow';
import { GridPanel } from './GridPanel';
import { TierTwistPanel } from './TierTwistPanel';
import { DispatchBoard } from './DispatchBoard';

export function SourcesPanel() {
  const sources = useGame((s) => s.display.sources);
  const credits = useGame((s) => s.display.credits);
  const crew = useGame((s) => s.display.crew.slots);
  const tier = useGame((s) => s.display.tier);
  // Progressive disclosure: the game opens as just "buy a thing", and each
  // system slots in above the sources as it comes online.
  const unlocks = useGame((s) => s.display.unlocks);

  return (
    <div className="flex flex-col gap-2 p-3">
      {unlocks.board && <DispatchBoard />}
      {unlocks.transmission && <GridPanel />}
      <TierTwistPanel />
      {sources.map((src, i) => (
        // The first row is the credits beat's anchor once the sheet is open.
        <div key={src.id} {...(i === 0 ? { 'data-tutorial': 'first-source' } : {})}>
          <SourceRow src={src} slot={i} tier={tier} credits={credits} crew={unlocks.crew ? crew[i] : undefined} />
        </div>
      ))}
    </div>
  );
}
