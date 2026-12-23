import { useState } from 'react';
import { useGame } from '../../store/gameStore';
import { formatShort } from '../../engine/format';
import { fx } from '../feedback';
import { StarIcon } from './icons';
import { Postcard } from './Postcard';

export function AscendPanel() {
  const ascendView = useGame((s) => s.display.ascend);
  const kp = useGame((s) => s.display.kp);
  const tier = useGame((s) => s.display.tier);
  const mega = useGame((s) => s.display.mega);
  const doAscend = useGame((s) => s.actions.doAscend);
  const [confirming, setConfirming] = useState(false);

  return (
      <div className="card p-3.5">
        <Postcard tier={tier + 1} />
        <div className="mt-2.5 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-extrabold leading-none text-ink-dim">Next stop</div>
            <h2 className="mt-1 font-display text-[23px] leading-[1.05] text-ascend">{ascendView.nextEra}</h2>
          </div>
          <div className="well shrink-0 px-3 py-1.5 text-center">
            <div className="flex items-center gap-1 font-display text-[20px] leading-none text-ascend">
              <StarIcon size={20} />+{formatShort(ascendView.projected)}
            </div>
            <div className="mt-1 text-[11.5px] leading-none text-ink-dim">Kardashev Points</div>
          </div>
        </div>
        <p className="mt-2 text-[13.5px] leading-snug text-ink-dim">
          There you power <span className="text-ink">{ascendView.nextScale}</span>. You have {formatShort(kp)} KP, and every one makes everything faster.
        </p>
        <div className="mt-2.5 flex flex-col gap-1 text-[13px] font-extrabold leading-snug">
          <div><span className="font-display text-ok">Keep</span> research, KP, gifts, Credits and hats</div>
          <div><span className="font-display text-danger">Leave</span> your generators, grid and this Wonder</div>
        </div>

        {!ascendView.can ? (
          <div className="mt-3">
            <div className="flex justify-between text-[13px] font-extrabold">
              <span>First, finish {mega.name}</span>
              <span className="text-volt">{Math.floor(mega.progress * 100)}%</span>
            </div>
            <div className="bar mt-1" aria-hidden>
              <span style={{ width: `${mega.progress * 100}%` }} />
            </div>
          </div>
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
              Yes, ascend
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
            Ascend for +{formatShort(ascendView.projected)} KP
          </button>
        )}
      </div>
  );
}
