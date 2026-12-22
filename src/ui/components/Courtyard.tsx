import { useCallback, useEffect, useRef } from 'react';
import { useGame } from '../../store/gameStore';
import { formatShort } from '../../engine/format';
import { transmissionFor } from '../../content/transmissions';
import { fx, type At } from '../feedback';
import { DESIGN_W, devAgeOverride, World } from '../world/world';

/**
 * The living courtyard — the home screen IS the game world. The picture is one
 * canvas (`src/ui/world`); this component feeds it the display snapshot and lays
 * real buttons over the two things the game needs you to press, so they stay
 * reachable by VoiceOver, the keyboard and the tutorial.
 *
 * The altar is the primary tap target. Rather than invent a new manual-
 * generation mechanic, it fires **dispatch**, which already means "channel a
 * burst of power and sell it".
 */
export function Courtyard({ lifted }: { lifted: boolean }) {
  const sources = useGame((s) => s.display.sources);
  const dispatch = useGame((s) => s.display.dispatch);
  const doDispatch = useGame((s) => s.actions.doDispatch);
  const tier = useGame((s) => s.display.tier);
  const pps = useGame((s) => s.display.pps);
  const progress = useGame((s) => s.display.mega.progress);
  const stagesDone = useGame((s) => s.display.mega.stages.filter((st) => st.complete).length);
  const researched = useGame((s) => s.display.research.filter((r) => r.purchased).length);
  const lifetimePower = useGame((s) => s.display.lifetimePower);

  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hits = useRef<HTMLDivElement>(null);
  const altar = useRef<HTMLButtonElement>(null);
  const walter = useRef<HTMLButtonElement>(null);
  const world = useRef<World | null>(null);

  useEffect(() => {
    if (!canvas.current || !frame.current) return;
    let css = '';
    const w = new World(canvas.current, (next) => {
      if (next === css || !hits.current) return;
      css = next;
      hits.current.style.transform = next;
    });
    world.current = w;
    const fit = () => {
      const r = frame.current!.getBoundingClientRect();
      const hud = document.querySelector('[data-hud]')?.getBoundingClientRect();
      w.resize(r.width, r.height, hud ? hud.bottom - r.top : 210);
      const at = w.targets();
      const place = (el: HTMLElement | null, x: number, y: number) => {
        if (el) Object.assign(el.style, { left: `${x}px`, top: `${y}px` });
      };
      place(altar.current, at.altar.x - 46, at.altar.y - 142);
      place(walter.current, at.walter.x - 34, at.walter.y - 82);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(frame.current);
    // The header grows and shrinks (quests, warnings, the notch); recompose with it.
    const hudEl = document.querySelector('[data-hud]');
    if (hudEl) ro.observe(hudEl);
    w.start();
    return () => {
      ro.disconnect();
      w.stop();
      world.current = null;
    };
  }, []);

  useEffect(() => {
    world.current?.sync({
      tier: devAgeOverride() ?? tier,
      stations: sources.filter((s) => s.unlocked && s.owned > 0).map((s) => ({ id: s.id, label: s.name, owned: s.owned })),
      charge: dispatch.hasGeneration ? dispatch.charge : 0,
      ready: dispatch.canFire,
      progress,
      pace: Math.min(1, Math.log10(1 + pps) / 12),
    });
  }, [tier, sources, dispatch, progress, pps]);

  useEffect(() => world.current?.setLifted(lifted), [lifted]);

  // A finished stage or a new discovery is worth a hop from everyone.
  const was = useRef({ stagesDone, researched, tier });
  useEffect(() => {
    const prev = was.current;
    if (prev.tier === tier) {
      if (stagesDone > prev.stagesDone) world.current?.cheer(true);
      else if (researched > prev.researched) world.current?.cheer();
    }
    was.current = { stagesDone, researched, tier };
  }, [stagesDone, researched, tier]);

  /**
   * The altar fires on the finger lifting, not on `click` — because on iPhone it
   * never got a click at all.
   *
   * iOS delivers pointerdown, pointerup and touchend to the altar, then declines
   * to synthesize the click: WebKit suppresses a tap's click when content is
   * changing under it, reading the tap as a hover, and the altar sits in a scene
   * that animates constantly. Traced on the iOS Simulator with the three events
   * logged and no click, tutorial on screen or not.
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
    if (!result || result.creditsGained <= 0) {
      fx.deny();
      return;
    }
    const r = altar.current?.getBoundingClientRect();
    const at: At | undefined = r && { x: r.left + r.width / 2, y: r.top + r.height * 0.35 };
    world.current?.strike(result.peak);
    fx.channel(result.peak, at, `+${formatShort(Math.round(result.creditsGained))} CR`);
  }, [doDispatch]);

  const status = !dispatch.hasGeneration ? 'Build a power source first' : dispatch.canFire ? 'Tap the bolt!' : null;

  return (
    <div ref={frame} className="absolute inset-0 overflow-hidden">
      <canvas
        ref={canvas}
        className="absolute inset-0 h-full w-full"
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          if (world.current?.tap(e.clientX - r.left, e.clientY - r.top)) fx.boop();
        }}
        aria-hidden
      />

      {/* Real buttons in design units, carried by the world's own camera. */}
      <div ref={hits} className="pointer-events-none absolute left-0 top-0 h-0 origin-top-left" style={{ width: DESIGN_W }}>
        <button
          ref={altar}
          className="pointer-events-auto absolute h-[150px] w-[92px]"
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
          {status && (
            <span
              key={status}
              className={`badge-in absolute left-1/2 top-[158px] block w-max rounded-full border-[2.5px] px-3 py-0.5 font-display text-[13px] ${dispatch.canFire ? 'peak-pulse' : ''}`}
              style={{
                translate: '-50% 0',
                borderColor: 'var(--ink)',
                background: dispatch.canFire ? 'var(--amber)' : '#fff6e2',
                color: 'var(--ink)',
              }}
            >
              {status}
            </span>
          )}
        </button>
        <button
          ref={walter}
          className="pointer-events-auto absolute h-[86px] w-[68px]"
          onPointerDown={() => {
            world.current?.boopWalter();
            fx.boop();
          }}
          onClick={(e) => {
            if (e.detail !== 0) return;
            world.current?.boopWalter();
            fx.boop();
          }}
          aria-label="Walter the cat"
        />
      </div>

      {/* Grid chatter — the only place the game talks about how big you've got. */}
      <p
        className="pointer-events-none absolute inset-x-6 text-center text-[12px] font-extrabold leading-tight transition-opacity duration-200"
        style={{
          bottom: 'calc(var(--dock-h) + env(safe-area-inset-bottom, 0px) + 12px)',
          color: '#fff',
          textShadow: '0 1.5px 0 var(--ink), 0 0 4px var(--ink)',
          opacity: lifted ? 0 : 1,
        }}
      >
        {transmissionFor(lifetimePower)}
      </p>
    </div>
  );
}
