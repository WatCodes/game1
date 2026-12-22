import { useGame } from '../../store/gameStore';

export function AchievementsList() {
  const achievements = useGame((s) => s.display.achievements);
  const mult = useGame((s) => s.display.achievementMult);
  const earned = achievements.filter((a) => a.earned).length;

  return (
    <div className="card p-3">
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-[17px]">Records</h3>
        <span className="font-mono text-[13px] text-ink-dim">
          {earned}/{achievements.length} · output <span className="text-volt">×{mult.toFixed(2)}</span>
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {achievements.map((a) => (
          <div
            key={a.id}
            className={`well px-2.5 py-2 ${
              a.earned ? '' : 'striped opacity-60'
            }`}
          >
            <div className={`text-[13px] font-extrabold ${a.earned ? 'text-volt' : 'text-ink-dim'}`}>
              {a.name}
            </div>
            <div className="text-[12px] leading-tight text-ink-dim">{a.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
