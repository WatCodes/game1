import type { ComponentType } from 'react';
import { fx } from '../feedback';
import { AmphoraIcon, ChartIcon, FlaskIcon, PawIcon, RiseIcon, TempleIcon } from './icons';

export type RailId = 'lab' | 'wonder' | 'market' | 'agora' | 'ascend';
export type DockId = 'sources' | RailId;

const ITEMS: { id: DockId; label: string; aria: string; Icon: ComponentType<{ size?: number }> }[] = [
  { id: 'sources', label: 'Power', aria: 'POWER SOURCES', Icon: PawIcon },
  { id: 'lab', label: 'Lab', aria: 'LAB', Icon: FlaskIcon },
  { id: 'wonder', label: 'Wonder', aria: 'WONDER', Icon: TempleIcon },
  { id: 'market', label: 'Market', aria: 'MARKET', Icon: ChartIcon },
  { id: 'agora', label: 'Agora', aria: 'AGORA', Icon: AmphoraIcon },
  { id: 'ascend', label: 'Ascend', aria: 'ASCEND', Icon: RiseIcon },
];

/**
 * Everything the game can open, in one row under the thumb. It replaced a rail
 * down the right edge, which covered a third of the courtyard and half the
 * buildings in it. It stays put while a sheet is open, so moving between
 * systems is one tap rather than close-then-open.
 */
export function Dock({ active, onSelect, badges }: { active: DockId | null; onSelect: (id: DockId) => void; badges?: Partial<Record<DockId, boolean>> }) {
  return (
    <nav
      className="safe-bottom absolute inset-x-0 bottom-0 z-40 border-t-[2.5px]"
      style={{ background: 'var(--bg)', borderColor: 'var(--ink)' }}
      aria-label="Game systems"
    >
      <div className="flex px-1" style={{ height: 'var(--dock-h)' }}>
        {ITEMS.map(({ id, label, aria, Icon }) => {
          const on = active === id;
          const nudge = !!badges?.[id] && !on;
          return (
            <button
              key={id}
              data-tutorial={id === 'sources' ? 'sources' : `rail-${id}`}
              className="dock-btn relative flex flex-1 flex-col items-center justify-center gap-0.5"
              onClick={() => {
                fx.tap();
                onSelect(id);
              }}
              aria-pressed={on}
              aria-label={aria}
            >
              <span className="dock-icon relative">
                <span className={`block ${nudge ? 'dock-nudge' : ''}`}>
                  <Icon size={36} />
                </span>
                {nudge && (
                  <span className="pip absolute -right-1.5 -top-1 h-3.5 w-3.5 rounded-full border-2" style={{ background: 'var(--danger)', borderColor: 'var(--ink)' }} />
                )}
              </span>
              <span className="dock-label font-display text-[12px] transition-colors">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
