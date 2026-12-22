import { useGame } from '../../store/gameStore';
import { formatShort } from '../../engine/format';
import type { QuestTarget } from '../../content/quests';
import { fx } from '../feedback';

/**
 * One line, always answering "what now?". Idle games lose people in the first
 * session to directionlessness more than to shallowness.
 *
 * While the quest chain lasts it shows the current quest, and a tap takes the
 * player straight to the panel where it's done (docs/LEGACY.md). After the
 * chain, it falls back to the derived objective.
 */
export function ObjectiveStrip({ onOpen }: { onOpen: (target: QuestTarget) => void }) {
  const quest = useGame((s) => s.display.quest);
  const objective = useGame((s) => s.display.objective);
  const skip = useGame((s) => s.actions.skipCurrentQuest);

  if (quest) {
    return (
      <div className="flex items-center gap-2 px-3 pb-2" role="status" aria-live="polite">
        <button
          className="btn btn-terra sheen flex min-w-0 flex-1 items-center gap-2 px-3 pt-1 text-left"
          onClick={() => {
            fx.tap();
            onOpen(quest.target);
          }}
        >
          <span className="font-display text-[13px]">Quest</span>
          <span className="min-w-0 flex-1 truncate text-[13px]">{quest.text}</span>
          <span className="shrink-0 font-mono text-[12px]">+{formatShort(quest.reward)} CR ›</span>
        </button>
        {quest.skippable && (
          <button className="shrink-0 px-1 py-1.5 text-[12px] text-ink-dim underline" onClick={skip}>
            Skip
          </button>
        )}
      </div>
    );
  }

  // The banner under this line says the same thing, with a way in.
  if (!objective || objective.id === 'upgrade-grid') return null;
  return (
    <div className="flex items-baseline gap-2 px-4 pb-2" role="status" aria-live="polite">
      <span className="sr-only">Next: </span>
      <span className="font-display text-[14px] leading-none text-volt" aria-hidden>
        ›
      </span>
      <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink">{objective.text}</span>
    </div>
  );
}
