import { useGame } from '../../store/gameStore';
import { formatPower, formatShort } from '../../engine/format';
import { CONFIG } from '../../content/config';
import { atEvent, fx } from '../feedback';
import { WonderView } from './WonderView';

/**
 * The Wonder pop-up (design 3a) — your signature megaproject, "watch it build"
 * energy in marble & gold. It rises tier by tier at the top of the panel while
 * the stage rail and readouts track progress, and you steer how much of the
 * grid feeds it right here rather than being sent to the Dispatch Board.
 *
 * The mockup's single "route to construction" slider is adapted to the shipped
 * three-rail board: this drives the **Project rail** (`setRoutePct`), and every
 * point it climbs is a point taken off Sell — that trade is stated, not hidden.
 */

/** ~time to fill up to the current authorized ceiling at the present inflow. */
function fillLabel(remaining: number, inflowPerSec: number): string {
  if (inflowPerSec <= 0) return 'Nothing is building.';
  const secs = remaining / inflowPerSec;
  if (secs < 1) return 'Fills any moment.';
  if (secs < 90) return `Fills in ~${Math.ceil(secs)}s.`;
  if (secs < 5400) return `Fills in ~${Math.ceil(secs / 60)} min.`;
  return `Fills in ~${(secs / 3600).toFixed(1)} h.`;
}

export function MegaprojectPanel() {
  const tier = useGame((s) => s.display.tier);
  const mega = useGame((s) => s.display.mega);
  const board = useGame((s) => s.display.board);
  const pps = useGame((s) => s.display.pps);
  const rp = useGame((s) => s.display.rp);
  const authorizeNextStage = useGame((s) => s.actions.authorizeNextStage);
  const setRoutePct = useGame((s) => s.actions.setRoutePct);
  const boardOpen = useGame((s) => s.display.unlocks.board);

  const pct = Math.floor(mega.progress * 100);
  const total = mega.stages.length;
  const done = mega.stages.filter((st) => st.complete).length;
  const currentStage = Math.min(done + 1, total);
  const atBoundary = !mega.complete && mega.committed >= mega.boundary - 1e-6;
  const allAuthorized = mega.stagesAuthorized >= total;

  const proj = Math.round(board.projPct * 100);
  const remaining = Math.max(0, mega.boundary - mega.committed);
  const inflow = pps * board.projPct; // intended Project-rail inflow, W/s

  return (
    <div className="cascade flex flex-col gap-3.5 p-3.5">
      <WonderView progress={mega.progress} tier={tier} building={mega.routePct > 0 && !mega.complete} label={`${mega.name}, ${pct}% built`} />

      {/* --- name + intent --- */}
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-[21px] leading-tight">{mega.name}</h2>
          <span className="shrink-0 font-mono font-display text-[21px] text-volt">{pct}%</span>
        </div>
        <p className="mt-0.5 font-body text-[13.5px] leading-snug text-ink-dim">
          Your signature Wonder. Complete it to ascend the Kardashev scale.
        </p>
      </div>

      {/* --- stage rail --- */}
      <div>
        <div className="flex gap-1.5">
          {mega.stages.map((st, i) => {
            const authorized = i < mega.stagesAuthorized;
            const fill = Math.max(0, Math.min(1, mega.progress * total - i));
            const filling = fill > 0 && fill < 1;
            return (
              <div key={i} className="flex-1">
                <div className={`stage-cell ${st.complete ? 'done' : ''} ${filling ? 'filling' : ''} ${!authorized ? 'striped opacity-50' : ''}`}>
                  <span style={{ width: `${fill * 100}%` }} />
                </div>
                <div
                  className={`mt-1 text-center text-[11.5px] leading-tight ${
                    st.complete ? 'text-volt' : authorized ? 'text-ink-dim' : 'text-ink-dim opacity-60'
                  }`}
                >
                  {authorized ? st.label : `${st.label}`}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between font-mono text-[12px] font-semibold text-ink-dim">
          <span>Stage {currentStage} of {total}</span>
          <span className="text-volt">
            {formatPower(mega.committed)} / {formatPower(mega.total)}
          </span>
        </div>
      </div>

      {mega.complete ? (
        <p className="card px-3.5 py-3 text-[15px] text-ascend">
          Construction complete. Ascension is available from the dock.
        </p>
      ) : (
        <>
          {/* --- route to construction (the Project rail, adapted) --- */}
          <div className="card px-3.5 py-3">
            <div className="flex items-baseline justify-between font-mono text-[13px] font-semibold">
              <label htmlFor="wonder-route" className="text-ink">Power into the Wonder</label>
              <span className="text-volt">{proj}%</span>
            </div>
            <input
              id="wonder-route"
              type="range"
              min={0}
              max={100}
              step={5}
              value={proj}
              disabled={!boardOpen}
              onChange={(e) => setRoutePct(Number(e.target.value) / 100)}
              className="mt-2.5 w-full accent-[var(--amber)] disabled:opacity-40"
            />
            {boardOpen ? (
              <p className="mt-1.5 font-body text-[13px] leading-snug text-ink-dim">
                Diverting {proj}% of generation. {fillLabel(remaining, inflow)}
                {proj > 0 && proj < 100 && <span> The rest still sells for Credits.</span>}
              </p>
            ) : (
              <p className="mt-1.5 font-body text-[13px] leading-snug text-ink-dim">
                Routing opens with the Dispatch Board, once the city has made{' '}
                {formatPower(CONFIG.UNLOCK_BOARD_POWER)}·s. Until then every Watt sells for Credits.
              </p>
            )}
          </div>

          {/* --- authorization: the RP gate --- */}
          {!allAuthorized &&
            (mega.authBlockedBy ? (
              <div className="well px-3.5 py-2.5">
                <p className="font-body text-[13.5px] leading-snug text-current">
                  <b>Next stage locked.</b> Research <span className="font-semibold">{mega.authBlockedBy}</span> in the Lab
                  to authorize it.
                </p>
              </div>
            ) : (
              <div className={"card px-3.5 py-3"}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-body text-[13.5px] leading-snug text-ink-dim">
                    {atBoundary ? 'Construction paused — authorize the next stage to continue.' : 'Authorize the next stage.'}
                  </p>
                  <button
                    className="btn btn-gold shrink-0 px-3 pt-1.5 font-display text-[14px]"
                    disabled={!mega.canAuthorize}
                    onClick={(e) => {
                      authorizeNextStage();
                      fx.upgrade(atEvent(e), 'Stage open');
                    }}
                  >
                    {formatShort(mega.nextStageRp)} RP
                    {rp < mega.nextStageRp && <span className="ml-1 opacity-70">(have {formatShort(Math.floor(rp))})</span>}
                  </button>
                </div>
              </div>
            ))}

          {/* --- the cost of the next stage: it dismantles your weakest plants --- */}
          {mega.decommissionPct > 0 && (
            <p className="well px-3.5 py-2.5 font-body text-[13.5px] leading-snug text-danger">
              Completing the next stage dismantles {Math.round(mega.decommissionPct * 100)}% of your fleet — your
              lowest-output plants go first.
            </p>
          )}

          <p className="px-0.5 text-[13px] leading-relaxed text-ink-dim">
            Each completed stage grants a permanent ×1.1 output bonus this run. Stages 3–5 need this tier's key research.
            Completing the Wonder unlocks Ascension.
          </p>
        </>
      )}
    </div>
  );
}
