import { useGame } from '../../store/gameStore';
import { WARDROBE } from '../../content/wardrobe';
import { MedalIcon } from './icons';

/** Records: +1% output each, and some of them come with a hat. */
export function AchievementsList() {
  const achievements = useGame((s) => s.display.achievements);
  const mult = useGame((s) => s.display.achievementMult);
  const earned = achievements.filter((a) => a.earned).length;
  // What's next, then the trophies.
  const sorted = [...achievements].sort((a, b) => Number(a.earned) - Number(b.earned));

  return (
    <div className="card p-3">
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-[20px]">Records</h3>
        <span className="text-[13px] font-extrabold text-ink-dim">
          output <span className="text-volt">×{mult.toFixed(2)}</span>
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="bar flex-1" aria-hidden>
          <span style={{ width: `${(earned / achievements.length) * 100}%` }} />
        </div>
        <span className="font-display text-[14px]">
          {earned}/{achievements.length}
        </span>
      </div>
      <div className="mt-2.5 flex flex-col gap-1.5">
        {sorted.map((a) => {
          const hat = WARDROBE.find((h) => h.record === a.id);
          return (
            <div key={a.id} className="well flex items-center gap-2.5 px-2.5 py-1.5">
              <MedalIcon size={34} color={a.earned ? '#ffce2e' : '#33477f'} ribbon={a.earned ? '#f0703c' : '#2a3b6d'} />
              <div className="min-w-0 flex-1">
                <div className={`text-[14px] font-extrabold leading-tight ${a.earned ? 'text-volt' : ''}`}>{a.name}</div>
                <div className="text-[12.5px] leading-tight text-ink-dim">{a.desc}</div>
              </div>
              {hat && <span className="shrink-0 rounded-full border-2 px-2 py-0.5 text-[11px] font-extrabold" style={{ borderColor: 'var(--ink)', background: a.earned ? '#ff6fae' : 'var(--bg-raised)', color: a.earned ? 'var(--ink)' : 'var(--text-dim)' }}>{hat.name}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
