import { StormButton } from './StormButton';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from '../../store/gameStore';
import { formatShort } from '../../engine/format';
import { transmissionFor } from '../../content/transmissions';
import { fx, type At } from '../feedback';
import { CONFIG } from '../../content/config';
import type { HatId } from '../world/hats';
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
export function Courtyard({ lifted, covered, idle, away, onBuild }: {
  /** The half-height sheet is up: lift the scene above it. */
  lifted: boolean;
  /** A full sheet hides the scene entirely. */
  covered: boolean;
  /** Nothing is open over the courtyard, so a spark mouse may turn up. */
  idle: boolean;
  /** A full-screen scene is playing. The courtyard makes an entrance after it. */
  away: boolean;
  onBuild: () => void;
}) {
  const sources = useGame((s) => s.display.sources);
  const dispatch = useGame((s) => s.display.dispatch);
  const doDispatch = useGame((s) => s.actions.doDispatch);
  const tier = useGame((s) => s.display.tier);
  const pps = useGame((s) => s.display.pps);
  const progress = useGame((s) => s.display.mega.progress);
  const building = useGame((s) => s.display.mega.routePct > 0 && s.display.pps > 0 && !s.display.mega.complete);
  const credits = useGame((s) => s.display.credits);
  const crew = useGame((s) => s.display.crew);
  const hat = useGame((s) => s.display.hat);
  const twist = useGame((s) => s.display.tierTwist);
  const wantsSpark = useGame((s) => s.display.quest?.id === 'q-spark');
  const actions = useGame((s) => s.actions);
  const stagesDone = useGame((s) => s.display.mega.stages.filter((st) => st.complete).length);
  const researched = useGame((s) => s.display.research.filter((r) => r.purchased).length);
  const lifetimePower = useGame((s) => s.display.lifetimePower);

  // The grid chatter takes turns, slowly enough to read each one.
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setTurn((n) => n + 1), 16_000);
    return () => window.clearInterval(t);
  }, []);
  const line = transmissionFor(lifetimePower, turn);

  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hits = useRef<HTMLDivElement>(null);
  const altar = useRef<HTMLButtonElement>(null);
  const storm = useRef<HTMLDivElement>(null);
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
      // Toasts hang from the bottom of the header, whatever height it is today.
      if (hud) document.documentElement.style.setProperty('--hud', `${hud.bottom}px`);
      const at = w.targets();
      const place = (el: HTMLElement | null, x: number, y: number) => {
        if (el) Object.assign(el.style, { left: `${x}px`, top: `${y}px` });
      };
      place(altar.current, at.altar.x - 46, at.altar.y - 142);
      // Below the altar's own label: the bolt is ready again well before this goes.
      place(storm.current, at.altar.x, at.altar.y + 50);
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
      stations: sources.flatMap((s, slot) => (s.owned > 0 && slot < 4 ? [{ id: s.id, owned: s.owned, slot, bonus: s.milestoneMult, asleep: crew.slots[slot].asleep, energy: crew.slots[slot].energy, boss: crew.slots[slot].post }] : [])),
      plots: sources.flatMap((s, slot) => (s.owned > 0 || slot > 3 ? [] : [{ slot, ready: s.unlocked && credits >= s.cost1 }])),
      building,
      peak: dispatch.peakActive,
      launch: twist.kind === 'launchWindow' && twist.active,
      heat: twist.kind === 'accretion' ? twist.heat : 0,
      charge: dispatch.hasGeneration ? dispatch.charge : 0,
      ready: dispatch.canFire,
      progress,
      pace: Math.min(1, Math.log10(1 + pps) / 12),
    });
  }, [tier, sources, dispatch, progress, pps, building, credits, twist, crew]);

  useEffect(() => world.current?.wear((hat ?? undefined) as HatId | undefined), [hat]);
  // A sheet takes a moment to cover the scene; keep painting until it has.
  useEffect(() => {
    const t = window.setTimeout(() => world.current?.setCovered(covered), covered ? 450 : 0);
    return () => window.clearTimeout(t);
  }, [covered]);
  // Touch down in the new age once the title card lifts.
  const wasAway = useRef(away);
  useEffect(() => {
    if (wasAway.current && !away) world.current?.land();
    wasAway.current = away;
  }, [away]);

  // Spark mice: only when the player is looking at the courtyard with something
  // built. Session timing, not game state — see GAME_DESIGN §3.18.
  const sparksOn = idle && dispatch.hasGeneration;
  useEffect(() => {
    if (!sparksOn) return;
    let t = 0;
    const next = (first: boolean) => {
      const wait = wantsSpark && first ? 2.5 : CONFIG.SPARK_GAP_MIN_SECONDS + Math.random() * (CONFIG.SPARK_GAP_MAX_SECONDS - CONFIG.SPARK_GAP_MIN_SECONDS);
      t = window.setTimeout(() => {
        world.current?.releaseSpark(Math.random() < CONFIG.SPARK_GOLD_CHANCE);
        fx.squeak();
        // Still waiting on the first catch? Try again soon.
        if (wantsSpark) t = window.setTimeout(() => next(true), 9000);
        else next(false);
      }, wait * 1000);
    };
    next(true);
    return () => window.clearTimeout(t);
  }, [sparksOn, wantsSpark]);

  const onTap = (x: number, y: number, at: At) => {
    const hit = world.current?.tap(x, y);
    if (!hit) return;
    if (hit.kind === 'spark') {
      const got = actions.catchSparkMouse(hit.gold);
      fx.caught(hit.gold, at, got ? `+${formatShort(Math.round(got.creditsGained))} CR` : undefined);
    } else if (hit.kind === 'station') {
      // Wakes a sleeper; petting one that's working perks it up a little.
      if (actions.wakeCat(hit.slot) === 'woke') fx.wake(at);
      else {
        actions.petCat();
        fx.boop();
      }
    } else if (hit.kind === 'cat') {
      actions.petCat();
      fx.boop();
    } else if (hit.kind === 'bowl') {
      actions.fillBowl();
      fx.pour();
    } else if (hit.kind === 'plot') {
      fx.tap();
      onBuild();
    }
  };
  const boopWalter = () => {
    world.current?.boopWalter();
    actions.petCat();
    fx.boop();
  };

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

  const status = crew.allAsleep ? 'Wake a cat first' : !dispatch.hasGeneration ? 'Build a power source first' : dispatch.canFire ? 'Tap the bolt!' : null;

  return (
    <div ref={frame} className="absolute inset-0 overflow-hidden">
      <canvas
        ref={canvas}
        className="absolute inset-0 h-full w-full"
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onTap(e.clientX - r.left, e.clientY - r.top, { x: e.clientX, y: e.clientY });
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
            crew.allAsleep
              ? 'Channel the lightning. Every cat is asleep, so wake one first'
              : !dispatch.hasGeneration
              ? 'Channel the lightning. Needs a power source first'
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
        <div ref={storm} className="absolute h-0 w-0">
          <StormButton idle={idle && dispatch.hasGeneration} />
        </div>
        <button
          ref={walter}
          className="pointer-events-auto absolute h-[86px] w-[68px]"
          onPointerDown={boopWalter}
          onClick={(e) => {
            if (e.detail === 0) boopWalter();
          }}
          aria-label="Walter the cat"
        />
      </div>

      {/* Grid chatter — the only place the game talks about how big you've got. */}
      <p
        key={line}
        className="line-in pointer-events-none absolute inset-x-6 text-center text-[12px] font-extrabold leading-tight transition-opacity duration-200"
        style={{
          bottom: 'calc(var(--dock-h) + env(safe-area-inset-bottom, 0px) + 12px)',
          color: '#fff',
          textShadow: '0 1.5px 0 var(--ink), 0 0 4px var(--ink)',
          opacity: lifted ? 0 : 1,
        }}
      >
        {line}
      </p>
    </div>
  );
}
