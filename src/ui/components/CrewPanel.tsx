import { useState } from 'react';
import { CREW, MANAGERS, MANAGER_BY_ID, LUCK, RARITIES, type Rarity } from '../../content/crew';
import type { Id } from '../../engine/types';
import { formatShort, formatTime } from '../../engine/format';
import { useGame } from '../../store/gameStore';
import { atEvent, fx } from '../feedback';
import { RARITY_COLOR } from '../world/heroes';
import { HeroPortrait } from './HeroPortrait';
import { CatapultIcon } from './icons';
import { PLAY, useVideo } from '../hooks/useVideo';

/**
 * Preview builds (`VITE_PREVIEW=1`) get test tools so the launch can be tried
 * over and over. Substituted at build time like DEV_MODE: absent from the
 * shipped bundle, not hidden in it.
 */
const TOOLS = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1';

export function effectText(id: Id, level: number): string {
  const r = MANAGER_BY_ID[id].rarity;
  const pct = Math.round(CREW.BONUS[r] * (1 + CREW.LEVEL_STEP * (Math.max(1, level) - 1)) * 100);
  const wakes = `Wakes the cat after ${CREW.WAKE_DELAY[r]}s. +${pct}% power.`;
  return [wakes, wakes, `Runs its source and the ones beside it. +${pct}% power.`, `The cat never sleeps. +${pct}% power, and regular Grid Surges.`][r];
}

function RarityTag({ r }: { r: Rarity }) {
  return (
    <span className="rounded-full border-2 px-2 font-display text-[12px] leading-[1.35]" style={{ background: RARITY_COLOR[r], borderColor: 'var(--ink)', color: 'var(--ink)' }}>
      {RARITIES[r]}
    </span>
  );
}

export function CrewPanel({ onLaunch }: { onLaunch: () => void }) {
  const crew = useGame((s) => s.display.crew);
  const credits = useGame((s) => s.display.credits);
  const { postManager, buyLaunch, previewTool, watchForLaunch } = useGame((s) => s.actions);
  const [picked, setPicked] = useState<Id | null>(null);
  const [showOdds, setShowOdds] = useState(false);
  const ready = crew.launches > 0;
  const [watching, watch] = useVideo(watchForLaunch, fx.upgrade);
  const met = MANAGERS.filter((m) => crew.roster[m.id]).length;

  return (
    <div className="cascade flex flex-col gap-3 p-3">
      <div className="card p-3">
        <div className="flex items-center gap-3">
          <CatapultIcon size={58} />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[20px] leading-tight">The Catapult</h2>
            <p className="mt-0.5 text-[13px] leading-snug text-ink-dim">Good timing builds luck. The farther the urn flies, the rarer the manager inside.</p>
          </div>
        </div>
        <button className={`btn btn-gold mt-3 w-full pb-3.5 pt-2.5 font-display text-[19px] ${ready ? 'sheen' : ''}`} disabled={!ready} onClick={onLaunch}>
          {ready ? `Launch! (${crew.launches} ready)` : 'No launches ready'}
        </button>
        {!ready && crew.video.left > 0 && (
          <button className="btn btn-gold mt-2 w-full pb-2.5 pt-1.5 font-display text-[15px]" disabled={watching || crew.video.wait > 0} onClick={watch}>
            {crew.video.wait > 0 ? `Next video launch in ${formatTime(Math.ceil(crew.video.wait))}` : `${PLAY}${PLAY ? 'Watch for a launch' : 'Take a free launch'} (${crew.video.left} left today)`}
          </button>
        )}
        {!ready && (
          <button
            className="btn btn-blue mt-2 w-full pb-2.5 pt-1.5 font-display text-[15px]"
            disabled={!crew.canBuy}
            onClick={(e) => (buyLaunch() ? fx.upgrade(atEvent(e), '+1 launch') : fx.deny())}
          >
            Buy a launch for {formatShort(crew.price)} CR
          </button>
        )}
        {!ready && !crew.canBuy && credits >= crew.price && (
          <p className="mt-1.5 text-center text-[12.5px] leading-snug text-ink-dim">Launches only take Credits you earned, not ones you bought.</p>
        )}
        <div className="mt-2 flex items-center justify-between gap-2 text-[13px] text-ink-dim">
          <span>{crew.refillIn === null ? 'Free launches are full' : `Free launch in ${formatTime(Math.ceil(crew.refillIn))}`}</span>
          <button className="min-h-[36px] px-1 underline" onClick={() => setShowOdds((v) => !v)} aria-expanded={showOdds}>
            {showOdds ? 'Hide odds' : 'See odds'}
          </button>
        </div>
        {showOdds && (
          <div className="badge-in well mt-1 px-3 py-2">
            <table className="w-full text-right font-mono text-[12.5px]">
              <thead>
                <tr>
                  <th className="text-left text-ink-dim">Luck</th>
                  {RARITIES.map((r, i) => <th key={r} className="py-1" style={{ color: RARITY_COLOR[i as Rarity] }}>{r}</th>)}
                </tr>
              </thead>
              <tbody>
                {LUCK.map((t) => (
                  <tr key={t.name}>
                    <th className="py-1 text-left">{t.name}</th>
                    {t.odds.map((o, i) => <td key={i}>{o}%</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1.5 text-[12.5px] leading-snug text-ink-dim">
              Six skill checks build luck: three on the ground, three in the air. Skip counts the rest as Good.{' '}
              Epic or better is guaranteed {crew.pityIn === 1 ? 'on your next launch' : `within ${crew.pityIn} launches`}.
              {crew.launched === 0 && ' Your first launch is always Rare or better.'}
            </p>
          </div>
        )}
      </div>

      <div className="card p-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-[20px]">Your managers</h2>
          <span className="font-display text-[14px] text-ink-dim">{met}/{MANAGERS.length} met</span>
        </div>
        <p className="mt-0.5 text-[13px] leading-snug text-ink-dim">Cats get tired and stop until someone wakes them. A manager does it for you. Tap one to give it a job.</p>
        <ul className="mt-2 flex flex-col gap-1.5">
          {[...MANAGERS].reverse().map((m) => {
            const level = crew.roster[m.id] ?? 0;
            const slot = crew.slots.find((s) => s.post === m.id);
            const open = picked === m.id;
            return (
              <li key={m.id} className="well overflow-hidden" style={{ opacity: level ? 1 : 0.75 }}>
                <button
                  className="flex w-full items-center gap-2.5 px-2 py-1.5 text-left"
                  disabled={!level}
                  onClick={() => {
                    fx.tap();
                    setPicked(open ? null : m.id);
                  }}
                  aria-expanded={open}
                >
                  <div className="shrink-0 overflow-hidden rounded-[13px] border-[2.5px]" style={{ borderColor: 'var(--ink)', background: level ? RARITY_COLOR[m.rarity] : 'var(--bg-raised)' }}>
                    <HeroPortrait id={m.id} met={level > 0} size={62} />
                  </div>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-[16.5px] leading-tight">{level ? m.name : '???'}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[12px]">
                      <RarityTag r={m.rarity} />
                      {level > 0 && <span className="text-ink-dim">{level >= CREW.MAX_LEVEL ? 'Top level' : `Level ${level}`}</span>}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] leading-snug text-ink-dim">{effectText(m.id, level)}</span>
                    {level > 0 && <span className={`block text-[12.5px] leading-snug ${slot ? 'text-ok' : 'text-volt'}`}>{slot ? `Running the ${slot.name}` : 'Needs a job. Tap to pick one'}</span>}
                  </span>
                </button>
                {open && (
                  <div className="grid grid-cols-2 gap-1.5 px-2 pb-2">
                    {crew.slots.filter((s) => s.owned > 0 || s.unlocked).map((s) => (
                      <button
                        key={s.slot}
                        className={`btn min-h-[48px] px-2 pt-1 text-left text-[13px] leading-tight ${s.post === m.id ? 'btn-gold' : ''}`}
                        onClick={(e) => {
                          const off = s.post === m.id;
                          postManager(s.slot, off ? null : m.id);
                          if (off) fx.tap();
                          else fx.upgrade(atEvent(e));
                          setPicked(null);
                        }}
                      >
                        {s.name}
                        <span className="block text-[11.5px] opacity-75">
                          {s.post === m.id ? 'Tap to take off' : s.post ? `Replaces ${MANAGER_BY_ID[s.post].name}` : 'Nobody here yet'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {TOOLS && (
        <div className="card p-3">
          <h2 className="font-display text-[16px] text-danger">Preview tools</h2>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-[12.5px]">
            {([['launches', '+10 launches'], ['credits', '+10 min of CR'], ['tired', 'Tire every cat'], ['legend', 'Rig a Legendary'], ['waits', 'Skip video waits']] as const).map(([k, t]) => (
              <button key={k} className="btn min-h-[46px] px-1" onClick={() => previewTool(k)}>{t}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
