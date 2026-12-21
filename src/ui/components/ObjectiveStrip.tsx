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
      <div className="flex items-center gap-2 border-b border-line/60 px-3 py-1.5" role="status" aria-live="polite">
        <button
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
          onClick={() => {
            fx.tap();
            onOpen(quest.target);
          }}
        >
          <span className="text-[9px] uppercase tracking-wider" style={{ color: 'var(--amber)' }}>
            quest
          </span>
          <span className="min-w-0 flex-1 truncate text-[11px] text-ink">{quest.text}</span>
          <span className="shrink-0 font-mono text-[10px] text-ink-dim">+{formatShort(quest.reward)} CR ›</span>
        </button>
        {quest.skippable && (
          <button className="shrink-0 font-mono text-[9px] uppercase text-ink-dim underline" onClick={skip}>
            skip
          </button>
        )}
      </div>
    );
  }

  if (!objective) return null;
  return (
    <div className="flex items-center gap-2 border-b border-line/60 px-3 py-1.5" role="status" aria-live="polite">
      <span className="text-[9px] uppercase tracking-wider text-ink-dim">next</span>
      <span className="min-w-0 flex-1 truncate text-[11px] text-ink">{objective.text}</span>
    </div>
  );
}
