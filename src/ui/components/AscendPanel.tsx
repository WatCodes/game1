import { useState } from 'react';
import { useGame } from '../../store/gameStore';
import { formatShort } from '../../engine/format';
import { fx } from '../feedback';

export function AscendPanel() {
  const ascendView = useGame((s) => s.display.ascend);
  const kp = useGame((s) => s.display.kp);
  const mega = useGame((s) => s.display.mega);
  const doAscend = useGame((s) => s.actions.doAscend);
  const [confirming, setConfirming] = useState(false);

  return (
      <div className="card p-3.5">
        <h2 className="font-display text-[20px] text-ascend">Ascension</h2>
        <p className="mt-1 text-[13.5px] leading-relaxed text-ink-dim">
          Reset your buildout and graduate to the <span className="text-ink">{ascendView.nextEra}</span> — powering{' '}
          <span className="text-ink">{ascendView.nextScale}</span>.
        </p>

        <div className="mt-3 well px-3 py-2 text-[15px]">
          <div className="flex justify-between">
            <span className="text-ink-dim">Projected gain</span>
            <span className="text-ascend">+{formatShort(ascendView.projected)} KP</span>
          </div>
          <div className="mt-1 flex justify-between text-xs">
            <span className="text-ink-dim">Current</span>
            <span>{formatShort(kp)} KP</span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-[13px] leading-relaxed">
          <div className="well p-2.5 text-ink-dim">
            <div className="font-display text-[15px] text-danger">Resets</div>
            Power sources · stored power · run milestones · megaproject
          </div>
          <div className="well p-2.5 text-ink-dim">
            <div className="font-display text-[15px] text-ok">Keeps</div>
            Kardashev Points · all research · RP · Pantheon gifts
          </div>
        </div>

        {!ascendView.can ? (
          <p className="mt-3 text-[13px] text-ink-dim">
            Blocked: complete the <span className="text-ink">{mega.name}</span> first (
            {Math.floor(mega.progress * 100)}% built).
          </p>
        ) : confirming ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              className="btn btn-violet sheen px-3 py-2.5 font-display text-[16px]"
              onClick={() => {
                doAscend(); // the overlay plays the rest
                fx.gather();
                setConfirming(false);
              }}
            >
              Confirm — Ascend
            </button>
            <button
              className="btn px-3 py-2.5 font-display text-[16px]"
              onClick={() => setConfirming(false)}
            >
              Not yet
            </button>
          </div>
        ) : (
          <button
            className="btn btn-violet sheen mt-3 w-full px-3 py-3 font-display text-[18px]"
            onClick={() => setConfirming(true)}
          >
            ⚡ Ascend — +{formatShort(ascendView.projected)} KP
          </button>
        )}
      </div>
  );
}
