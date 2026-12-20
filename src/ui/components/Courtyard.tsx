import { useCallback, useRef, useState } from 'react';
import { useGame } from '../../store/gameStore';
import { formatShort } from '../../engine/format';
import { transmissionFor } from '../../content/transmissions';
import { DEFAULT_CATS, WALTER, devAgeOverride, frameForTier } from './AgeFrame';
import { fx } from '../feedback';

/**
 * The living courtyard (design 2a) — the home screen IS the game world.
 * Shapes, colours and motion are ported from the Greek Courtyard mockup.
 *
 * The altar is the primary tap target. Rather than invent a new manual-
 * generation mechanic, it fires **dispatch**, which already means "channel a
 * burst of power and sell it" — so the courtyard drives a real system instead
 * of being scenery with a button glued on.
 *
 * The backdrop swaps per age (design 4b, `AgeFrame.tsx`); everything below —
 * altar, plinth, installations, cats — is age-agnostic and recolours from the
 * scenery tokens the frame sets.
 */

interface Pop {
  id: number;
  amount: number;
  x: number;
}

let popSeq = 0;

export function Cat({
  className = '',
  body,
  bodyDeep,
  ear,
  tail,
  eye,
  bib,
  name,
  flip = false,
  delay = 0,
}: {
  className?: string;
  body: string;
  bodyDeep: string;
  ear: string;
  tail: string;
  eye: string;
  bib?: string;
  name?: string;
  flip?: boolean;
  delay?: number;
}) {
  /**
   * Poking a cat makes it hop and purr. Purely decorative — no state, no
   * rewards, nothing saved. A counter rather than a boolean so repeated pokes
   * restart the animation instead of being swallowed while one is running.
   */
  const [poke, setPoke] = useState(0);
  const named = Boolean(name);

  return (
    <div
      className={`absolute ${className}`}
      onPointerDown={() => {
        setPoke((n) => n + 1);
        fx.boop();
      }}
      style={{ pointerEvents: 'auto', cursor: 'pointer' }}
      role={named ? 'button' : undefined}
      aria-label={named ? `${name} the cat` : undefined}
    >
      {poke > 0 && (
        <span
          key={poke}
          className="purr-up pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[9px] font-semibold"
          style={{ color: 'var(--scene-ink, #2c2318)' }}
          aria-hidden
        >
          {name ?? 'prrp'}
        </span>
      )}
      <div key={`shake-${poke}`} className={poke > 0 ? 'cat-poke' : ''}>
      {/* soft contact shadow */}
      <div
        className="absolute -bottom-1 left-0 h-2 w-[34px] rounded-[50%] blur-[2px]"
        style={{ background: 'rgba(0,0,0,.16)' }}
      />
      <div
        className="tail absolute bottom-2 h-[22px] w-[7px] rounded-[7px]"
        style={{ background: tail, animationDelay: `${delay}s`, [flip ? 'left' : 'right']: '-7px' }}
      />
      {/* body */}
      <div
        className="h-[30px] w-[28px]"
        style={{ background: `linear-gradient(160deg, ${body}, ${bodyDeep})`, borderRadius: '48% 48% 42% 42%' }}
      />
      {/* head */}
      <div
        className="absolute left-1 top-[-13px] h-5 w-[22px] rounded-full"
        style={{ background: `linear-gradient(160deg, ${body}, ${ear})` }}
      />
      {/* ears */}
      <div
        className="absolute left-1 top-[-19px] h-0 w-0"
        style={{ borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderBottom: `10px solid ${ear}` }}
      />
      <div
        className="absolute left-[15px] top-[-19px] h-0 w-0"
        style={{ borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderBottom: `10px solid ${ear}` }}
      />
      {/* eyes — one dot plus a box-shadow twin, as in the mockup */}
      <div
        className="absolute left-[9px] top-[-5px] h-[3px] w-[3px] rounded-full"
        style={{ background: eye, boxShadow: `6px 0 0 ${eye}` }}
      />
      {/* tuxedo bib: chest blaze and two front paws. Drawn over the body, under
          the head, so the head gradient still reads as the top of the cat. */}
      {bib && (
        <>
          <div
            className="absolute left-[9px] top-[-2px] h-[19px] w-[11px]"
            style={{ background: bib, borderRadius: '46% 46% 40% 40%' }}
          />
          <div
            className="absolute left-[7px] top-[24px] h-[5px] w-[6px] rounded-[3px]"
            style={{ background: bib }}
          />
          <div
            className="absolute left-[16px] top-[24px] h-[5px] w-[6px] rounded-[3px]"
            style={{ background: bib }}
          />
        </>
      )}
      </div>
    </div>
  );
}

export function Courtyard() {
  const sources = useGame((s) => s.display.sources);
  const dispatch = useGame((s) => s.display.dispatch);
  const doDispatch = useGame((s) => s.actions.doDispatch);

  const tier = useGame((s) => s.display.tier);
  const lifetimePower = useGame((s) => s.display.lifetimePower);
  const frame = frameForTier(devAgeOverride() ?? tier);
  const cats = frame.cats ?? DEFAULT_CATS;

  const [pops, setPops] = useState<Pop[]>([]);
  // The flash over the altar; keyed so each channel restarts the animation.
  const [burst, setBurst] = useState<{ id: number; peak: boolean } | null>(null);

  // Installations follow the real buildout — the courtyard should be a readout
  // of the grid, not decoration.
  const built = sources.filter((s) => s.unlocked && s.owned > 0).slice(0, 2);

  /**
   * The altar fires on the finger lifting, not on `click` — because on iPhone it
   * never got a click at all.
   *
   * iOS delivers pointerdown, pointerup and touchend to the altar, then declines
   * to synthesize the click: WebKit suppresses a tap's click when content is
   * changing under it, reading the tap as a hover, and the altar sits in a scene
   * that animates constantly (the bolt flickers and floats, the display refreshes
   * at 12 Hz). Traced on the iOS Simulator with the three events logged and no
   * click, tutorial on screen or not. Every other button worked; this one never
   * did. So "Channel doesn't work" was two bugs: 1.0.1 fixed the altar having
   * nothing to sell on a fresh save, and this is the other one — it could not be
   * tapped. The 1.0.1 fix was verified with scripted `.click()`, which skips
   * exactly the step iOS drops; that is how this survived.
   *
   * `pressed` requires the press to start on the altar, so dragging a finger
   * across it does not fire. `onClick` still handles keyboard activation, which
   * arrives with `detail === 0`; pointer-originated clicks (detail ≥ 1) are
   * ignored there, so desktop browsers — which do fire the click — cannot
   * double-channel.
   */
  const pressed = useRef(false);
  const channel = useCallback(() => {
    // Use the same receipt as the toast. Balance changes include passive sales and purchases.
    const result = doDispatch();
    if (result && result.creditsGained > 0) {
      fx.channel(result.peak);
      setBurst({ id: ++popSeq, peak: result.peak });
      const gained = result.creditsGained;
      const id = ++popSeq;
      setPops((p) => [...p.slice(-4), { id, amount: gained, x: 42 + Math.random() * 16 }]);
      window.setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 2600);
    }
  }, [doDispatch]);

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={frame.vars as React.CSSProperties}
    >
      <frame.Backdrop />

      {/* --- the altar: primary tap target --- */}
      <div
        className="glowpulse absolute left-1/2 top-[52%] h-[150px] w-[150px] rounded-full"
        style={{ background: 'radial-gradient(circle, rgba(184,137,47,.5), transparent 70%)' }}
      />
      {burst && (
        <div
          key={burst.id}
          className="absolute left-1/2 top-[52%] h-[200px] w-[200px] -translate-x-1/2 -translate-y-[130px]"
          aria-hidden
        >
          <div className={`fx-altar-burst ${burst.peak ? 'fx-peak' : ''}`} />
        </div>
      )}
      <button
        className="pointer-events-auto absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-[92px] text-center disabled:opacity-70"
        onPointerDown={() => {
          pressed.current = true;
        }}
        onPointerUp={() => {
          if (!pressed.current) return;
          pressed.current = false;
          channel();
        }}
        onPointerLeave={() => {
          pressed.current = false;
        }}
        onPointerCancel={() => {
          pressed.current = false;
        }}
        onClick={(e) => {
          if (e.detail === 0) channel(); // keyboard only; pointers fire on pointerup
        }}
        data-tutorial="altar"
        disabled={!dispatch.canFire}
        aria-label={
          !dispatch.hasGeneration
            ? 'Channel the lightning — needs a power source first'
            : dispatch.canFire
              ? 'Channel the lightning'
              : 'Charging'
        }
      >
        <span
          className={`bolt-shape mx-auto block h-16 w-10 ${dispatch.canFire ? 'flick floaty' : ''}`}
          style={{
            background: 'linear-gradient(#ffe08a, var(--amber))',
            filter: dispatch.canFire
              ? 'drop-shadow(0 0 14px rgba(184,137,47,.9))'
              : 'grayscale(.5) opacity(.55)',
          }}
        />
      </button>
      {/* plinth, two tiers */}
      <div
        className="absolute left-1/2 top-[52%] h-[30px] w-[76px] -translate-x-1/2"
        style={{ background: 'linear-gradient(var(--marble), var(--marble-deep))', clipPath: 'polygon(14% 0, 86% 0, 100% 100%, 0 100%)' }}
      />
      <div
        className="absolute left-1/2 top-[calc(52%+26px)] h-4 w-24 -translate-x-1/2"
        style={{ background: 'var(--stone-deep)', clipPath: 'polygon(10% 0, 90% 0, 100% 100%, 0 100%)' }}
      />
      <div
        className="absolute left-1/2 top-[calc(52%+46px)] -translate-x-1/2 whitespace-nowrap font-mono text-[8px] font-semibold"
        style={{ letterSpacing: '.16em', color: 'var(--scene-ink)' }}
      >
        {/*
          Three states, not two. Without generation the altar has nothing to
          dispatch, and saying CHARGING there is a lie that resolves into another
          lie — the bar fills to 100%, the bolt lights up, and tapping still does
          nothing. Name the actual blocker instead.
        */}
        {!dispatch.hasGeneration
          ? 'NEEDS A POWER SOURCE'
          : dispatch.canFire
            ? 'TAP TO CHANNEL ⚡'
            : `CHARGING ${Math.floor(dispatch.charge * 100)}%`}
      </div>

      {/* rising +CR from a channel */}
      {pops.map((p) => (
        <div
          key={p.id}
          className="rise absolute font-mono text-[13px] font-bold text-volt"
          style={{ left: `${p.x}%`, top: '46%' }}
        >
          +{formatShort(Math.round(p.amount))} CR
        </div>
      ))}

      {/* power-source installations, driven by the real buildout */}
      {built[0] && (
        <div className="absolute bottom-[26%] left-8">
          <div
            className="h-[26px] w-10 rounded"
            style={{ background: 'linear-gradient(var(--marble-deep), var(--stone-deep))', boxShadow: '0 4px 8px rgba(0,0,0,.18)' }}
          />
          <div
            className="absolute -top-[9px] left-1.5 h-3 w-7 rounded-[3px]"
            style={{ background: 'linear-gradient(90deg, var(--amber-dim), var(--amber))', boxShadow: '0 0 8px rgba(184,137,47,.6)' }}
          />
          <div className="mt-1 text-center font-mono text-[8px] font-semibold" style={{ color: 'var(--scene-ink)' }}>
            {built[0].name.split(' ')[0]} ×{built[0].owned}
          </div>
        </div>
      )}
      {built[1] && (
        <div className="absolute bottom-[29%] right-10">
          <div
            className="h-[30px] w-11 rounded"
            style={{ background: 'linear-gradient(var(--marble-deep), var(--stone))', boxShadow: '0 4px 8px rgba(0,0,0,.18)' }}
          />
          <div className="absolute -top-[14px] left-[14px] h-4 w-[5px] rounded-sm" style={{ background: 'var(--stone-deep)' }} />
          <div
            className="smoke absolute -top-6 left-[14px] h-1.5 w-1.5 rounded-full"
            style={{ background: 'rgba(120,110,90,.5)' }}
          />
          <div className="mt-1 text-center font-mono text-[8px] font-semibold" style={{ color: 'var(--scene-ink)' }}>
            {built[1].name.split(' ')[0]} ×{built[1].owned}
          </div>
        </div>
      )}

      {/* the cats — fur follows the age so they never sink into the floor */}
      <Cat className="floaty bottom-[28%] left-24 scale-105" {...cats[0]} />
      <Cat className="bottom-[24%] right-24 scale-[.82]" {...cats[1]} flip delay={0.8} />
      {/* Walter sits in every age, front and centre-left, closer to the camera
          than the other two. He is the same size in every era and never reskins
          — that is the point of him. */}
      <Cat className="bottom-[12%] left-10 scale-[.92]" {...WALTER} delay={1.6} />

      {/* Grid chatter. This line came across with the old world viewport — it's
          the only place the game talks about how big you've actually got. */}
      <div
        className="absolute inset-x-8 bottom-[13%] text-center font-body text-[10px] italic leading-snug"
        style={{ color: 'var(--scene-ink)', opacity: 0.75 }}
      >
        {transmissionFor(lifetimePower)}
      </div>
    </div>
  );
}
