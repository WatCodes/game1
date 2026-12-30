import { useEffect, useRef, useState } from 'react';
import { CREW, GRADES, LUCK, MANAGER_BY_ID, MAX_LUCK, RARITIES, type Rarity } from '../../content/crew';
import { oddsFor, type LaunchResult } from '../../engine/crew';
import type { PendingLaunch } from '../../engine/types';
import { formatShort } from '../../engine/format';
import { useGame } from '../../store/gameStore';
import { leaveStage, takeStage } from '../audio';
import { atEvent, fx } from '../feedback';
import { confetti } from '../fxlayer';
import { Hype } from '../hype';
import { WALTER_FUR, type Fur } from '../world/cat';
import type { HatId } from '../world/hats';
import { RARITY_COLOR } from '../world/heroes';
import { drawLaunch, LAUNCH_W, stage, type Shot } from '../world/launch';
import { Show } from '../world/launchShow';
import { effectText } from './CrewPanel';
import { HeroPortrait } from './HeroPortrait';
import { CatapultIcon } from './icons';

const SWEEP = 72; // degrees either side of centre
const calmMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Up in the sky's left corner, clear of the stations and the altar. */
export function CatapultButton({ onOpen }: { onOpen: () => void }) {
  const on = useGame((s) => s.display.unlocks.crew);
  const ready = useGame((s) => s.display.crew.launches);
  if (!on) return null;
  return (
    <button
      className="btn badge-in !absolute left-2.5 z-20 flex w-[66px] flex-col items-center px-0 pt-1 [@media(max-height:600px)]:w-[46px]"
      style={{ top: 'calc(var(--hud, 206px) + 8px)' }}
      onClick={() => {
        fx.tap();
        onOpen();
      }}
      aria-label={`Managers and the Catapult, ${ready} ${ready === 1 ? 'launch' : 'launches'} ready`}
      data-tutorial="crew"
    >
      <span className={ready > 0 ? 'dock-nudge' : ''}>
        <CatapultIcon size={36} />
      </span>
      <span className="font-display text-[11.5px] leading-tight [@media(max-height:600px)]:hidden">Managers</span>
      {ready > 0 && (
        <span
          className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full border-2 px-1 font-display text-[13px] leading-none"
          style={{ background: 'var(--danger)', borderColor: 'var(--ink)', color: 'var(--ink)' }}
        >
          {ready > 99 ? '99' : ready}
        </span>
      )}
    </button>
  );
}

const at = (deg: number, r = 112) => {
  const a = (deg * Math.PI) / 180;
  return `${150 + r * Math.sin(a)} ${146 - r * Math.cos(a)}`;
};
const arc = (from: number, to: number) => `M${at(from * SWEEP)}A112 112 0 0 1 ${at(to * SWEEP)}`;
/** The dial's colours, nearest the target last so they paint over the rest. */
const bands = (target: number) =>
  [GRADES[2], GRADES[1], GRADES[0]].map((g, i) => ({
    color: ['#4fc3f2', '#ff8a55', '#ffce2e'][i],
    d: arc(Math.max(-1, target - g.within), Math.min(1, target + g.within)),
  }));

const ASK = ['Tap on yellow!', 'Again! Faster!', 'Last one!'];

interface Shout { id: number; text: string; color: string; big: boolean }

/**
 * The luck mini game (docs/CREW.md). This is the screen around it: the dial, the
 * shouts, the luck meter. world/launchShow.ts runs the launch itself, and the
 * roll is saved on the first tap, so skipping or closing never costs a prize.
 */
export function Catapult({
  onClose,
}: {
  /** `toCity`: they won someone, so go and see. */
  onClose: (toCity: boolean) => void;
}) {
  const hat = useGame((s) => s.display.hat);
  const fur = useRef<Fur>(WALTER_FUR);
  fur.current = hat ? { ...WALTER_FUR, hat: hat as HatId } : WALTER_FUR;
  const { startLaunch, scoreCheck, settleLaunch } = useGame((s) => s.actions);
  const launches = useGame((s) => s.display.crew.launches);
  const canvas = useRef<HTMLCanvasElement>(null);
  const needle = useRef<SVGGElement>(null);
  const distance = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const aimBox = useRef<HTMLDivElement>(null);
  const show = useRef<Show | null>(null);
  const hype = useRef<Hype | null>(null);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<Shot['phase']>('wind');
  const [result, setResult] = useState<LaunchResult | null>(null);
  const [shout, setShout] = useState<Shout | null>(null);
  const [aim, setAim] = useState({ check: 0, target: 0, live: true });
  const [ringing, setRinging] = useState(false);
  const [luck, setLuck] = useState(0);
  const [begun, setBegun] = useState(false);

  // One soundtrack for as long as the Catapult is open.
  useEffect(() => {
    const on = takeStage();
    if (!on) return;
    const h = new Hype(on.ctx, on.out, on.music);
    h.start();
    hype.current = h;
    return () => {
      hype.current = null;
      h.stop();
      leaveStage();
    };
  }, []);

  useEffect(() => {
    const cv = canvas.current;
    const g = cv?.getContext('2d');
    if (!cv || !g) return;
    const calm = calmMotion();
    let pending: PendingLaunch | null = null;
    const it = new Show({
      calm,
      get hype() {
        return hype.current;
      },
      start: () => {
        pending = startLaunch();
        setBegun(pending !== null);
        return pending;
      },
      score: (grade) => {
        scoreCheck(grade);
        setLuck(pending?.luck ?? 0);
      },
      settle: settleLaunch,
      say: (text, color, big = false) => setShout((p) => ({ id: (p?.id ?? 0) + 1, text, color, big })),
      phase: (p, res) => {
        setPhase(p);
        setResult(res);
      },
      buzz: fx.buzz,
    });
    show.current = it;
    if (hype.current) {
      hype.current.drive = 0;
      hype.current.key = 0;
      hype.current.play('build');
    }
    let raf = 0;
    let last = performance.now();
    let lift = 0;
    let aimed = -2;
    let rang = false;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const { s } = it;
      if (s.phase === 'card') return;
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (!w || !h) return;
      const d = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
        cv.width = Math.round(w * d);
        cv.height = Math.round(h * d);
      }
      const k = w / LAUNCH_W;
      it.H = h / k;
      it.step(dt);
      // What React draws changes only when the show moves on.
      const now2 = it.ready ? it.done : -1;
      if (now2 !== aimed) {
        aimed = now2;
        setAim((a) => (it.ready ? { check: it.done, target: it.target, live: true } : { ...a, live: false }));
      }
      if ((s.ring !== null) !== rang) {
        rang = !rang;
        setRinging(rang);
      }
      needle.current?.setAttribute('transform', `rotate(${it.needle * SWEEP} 150 146)`);
      if (distance.current) distance.current.textContent = s.phase === 'fly' || s.phase === 'roll' ? `${Math.floor(s.x)} m` : '';
      if (marker.current) marker.current.style.left = `${Math.min(100, s.x / (CREW.ZONE_LENGTH * 0.04))}%`;
      if (aimBox.current) lift = Math.max(0, stage(it.H).ground - Math.max(it.H * 0.32, (h - aimBox.current.offsetHeight) / k - 34));
      const up = s.phase === 'wind' ? lift : s.phase === 'hold' ? lift * Math.max(0, 1 - s.t / 0.4) : 0;
      g.setTransform(k * d, 0, 0, k * d, 0, 0);
      drawLaunch(g, it.H, s, now / 1000, it.frozen ? 0 : dt, calm, up, fur.current);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [round, startLaunch, scoreCheck, settleLaunch]);

  const again = () => {
    setShout(null);
    setResult(null);
    setLuck(0);
    setBegun(false);
    setAim({ check: 0, target: 0, live: true });
    setPhase('wind');
    setRound((n) => n + 1);
  };

  const canLeave = !begun || phase === 'card';
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'Escape' && canLeave) onClose(phase === 'card');
      if ((e.key === ' ' || e.key === 'Enter') && phase !== 'card' && !(e.target as HTMLElement).closest?.('[data-no-launch]')) {
        e.preventDefault();
        show.current?.tap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, canLeave, phase]);

  const row = [...LUCK].reverse().find((l) => luck >= l.at)!;
  const best = 100 * oddsFor(luck)[3];
  const heat = luck / MAX_LUCK;

  return (
    <div
      className="absolute inset-0 z-50 touch-none select-none overflow-hidden"
      style={{ background: '#1a1230' }}
      role="dialog"
      aria-modal="true"
      aria-label="The Catapult"
      data-phase={phase}
      // Pointerdown, not click: iOS drops clicks over animating content, and
      // timing is the whole game here.
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest('[data-no-launch]')) show.current?.tap();
      }}
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
      {phase !== 'card' && (
        <div className="safe-top absolute inset-x-0 top-0 z-10">
          <div className="flex items-center gap-3 px-3 pt-3">
            <button data-no-launch className="btn min-h-[42px] shrink-0 px-4 font-display text-[15px]" onClick={() => (begun ? show.current?.skip() : onClose(false))}>
              {begun ? 'Skip' : 'Back'}
            </button>
            <div className="relative grid h-6 flex-1 grid-cols-4 rounded-full border-[2.5px]" style={{ borderColor: 'var(--ink)' }} aria-hidden>
              {RARITIES.map((name, i) => (
                <span key={name} style={{ background: RARITY_COLOR[i as Rarity], borderRadius: i === 0 ? '10px 0 0 10px' : i === 3 ? '0 10px 10px 0' : 0 }} />
              ))}
              <span ref={marker} className="absolute -top-2 h-9 w-3.5 -translate-x-1/2 rounded-full border-[2.5px]" style={{ background: '#fff6e6', borderColor: 'var(--ink)', left: 0 }} />
            </div>
          </div>
          {(phase === 'wind' || phase === 'fly') && (
            <div key={luck} className={`luck mx-3 mt-2.5 ${luck ? 'luck-up' : ''}`} style={{ '--luck': heat } as React.CSSProperties} data-luck={luck}>
              <span className="luck-fill" />
              <span className="relative">Luck: {row.name}</span>
              <span className="relative">Legendary {best.toFixed(2)}%</span>
            </div>
          )}
          <div
            ref={distance}
            data-distance
            className="relative z-10 mt-2 text-center font-display text-[46px] leading-none"
            style={{ color: '#fff6e6', WebkitTextStroke: '9px var(--ink)', paintOrder: 'stroke fill' }}
          />
        </div>
      )}
      {shout && phase !== 'card' && phase !== 'open' && (
        <div key={shout.id} className={`shout pointer-events-none absolute inset-x-0 flex items-center justify-center top-[23%] ${phase === 'fly' ? 'shout-air' : ''} ${phase === 'fly' || phase === 'roll' ? 'shout-low' : ''} ${shout.big ? 'shout-big' : ''}`} role="status">
          {shout.big && <span className="shout-star" aria-hidden><span style={{ background: shout.color }} /></span>}
          <span className="relative px-2 text-center font-display leading-none" style={{ color: shout.big ? '#fff6e6' : shout.color }}>{shout.text}</span>
        </div>
      )}
      {ringing && <p className="tap-now" aria-hidden>TAP!</p>}
      {phase === 'open' && <p className="tap-now tap-mash" role="status">SMASH IT!</p>}

      {phase === 'wind' && (
        <div ref={aimBox} className="safe-bottom absolute inset-x-0 bottom-0 px-4 pb-3 text-center" style={{ opacity: aim.live ? 1 : 0, transition: aim.live ? 'none' : 'opacity .2s .25s' }}>
          <svg viewBox="0 0 300 164" className={`mx-auto block w-[min(100%,300px,40vh)] ${aim.live ? 'dial-in' : ''} dial-${aim.check}`} key={aim.check} aria-hidden>
            <path d={arc(-1.04, 1.04)} fill="none" stroke="var(--ink)" strokeWidth="46" />
            <path d={arc(-1, 1)} fill="none" stroke="#8296c8" strokeWidth="38" />
            {bands(aim.target).map((b) => <path key={b.color} d={b.d} fill="none" stroke={b.color} strokeWidth="38" />)}
            <g ref={needle}><path d="M143 146L150 20l7 126z" fill="#fff6e6" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" /></g>
            <circle cx="150" cy="146" r="14" fill="var(--terra)" stroke="var(--ink)" strokeWidth="4.5" />
          </svg>
          <div className="btn btn-gold sheen mt-2 flex w-full items-center justify-center pb-4 pt-3 font-display text-[21px]" role="button" aria-label="Stop the needle">
            {ASK[aim.check]}
          </div>
          <p className="mt-2 text-[13px] font-extrabold" style={{ color: '#fff', textShadow: '0 1.5px 0 var(--ink), 0 0 4px var(--ink)' }}>
            {begun ? 'Better timing, better luck' : `${launches} ${launches === 1 ? 'launch' : 'launches'} ready`}
          </p>
        </div>
      )}
      {phase === 'card' && result && <Reveal res={result} onAgain={again} onClose={() => onClose(true)} />}
    </div>
  );
}

function Reveal({ res, onAgain, onClose }: { res: LaunchResult; onAgain: () => void; onClose: () => void }) {
  const crew = useGame((s) => s.display.crew);
  const sources = useGame((s) => s.display.sources);
  const post = useGame((s) => s.actions.postManager);
  const m = MANAGER_BY_ID[res.managerId];
  const color = RARITY_COLOR[m.rarity];
  const posted = crew.slots.some((s) => s.post === m.id);
  // Best open post: a line nobody covers yet, then the one earning the most.
  const open = posted
    ? undefined
    : crew.slots
        .filter((s) => s.owned > 0 && !s.post)
        .sort((a, b) => a.helpers.length - b.helpers.length || sources[b.slot].output - sources[a.slot].output)[0];
  const cta = 'btn mt-2.5 block w-full pb-3.5 pt-2.5 font-display text-[18px]';
  // Who is it? A shape first, longer the rarer they are. A tap gets on with it.
  const [seen, setSeen] = useState(calmMotion);
  useEffect(() => {
    if (seen) return;
    const t = window.setTimeout(() => setSeen(true), [550, 700, 1000, 1700][m.rarity]);
    return () => window.clearTimeout(t);
  }, [seen, m.rarity]);
  useEffect(() => {
    if (!seen || m.rarity < 2) return;
    confetti(m.rarity === 3 ? 160 : 70);
    if (m.rarity < 3) return;
    const t = [700, 1400].map((ms) => window.setTimeout(() => confetti(110), ms));
    return () => t.forEach(window.clearTimeout);
  }, [seen, m.rarity]);
  if (!seen) {
    return (
      <div data-no-launch className="absolute inset-0 flex items-center justify-center overflow-hidden" style={{ background: 'var(--ink)' }} onPointerDown={() => setSeen(true)}>
        <div className="cine-rays spin-slow absolute left-1/2 top-1/2 -ml-[600px] -mt-[600px] h-[1200px] w-[1200px]" style={{ background: `repeating-conic-gradient(${color} 0 9deg, transparent 9deg 24deg)` }} aria-hidden />
        <div className="who relative"><HeroPortrait id={m.id} size={Math.round(Math.min(300, window.innerWidth * 0.76))} /></div>
      </div>
    );
  }
  return (
    <div data-no-launch className="absolute inset-0 overflow-y-auto overflow-x-hidden text-center" style={{ background: color, touchAction: 'pan-y', color: 'var(--ink)' }}>
      <div className="pointer-events-none fixed left-1/2 top-[30%] -ml-[600px] -mt-[600px] h-[1200px] w-[1200px]" aria-hidden>
        <div className="cine-rays rays-light spin-slow h-full w-full" />
      </div>
      <div className="relative flex min-h-full flex-col items-center justify-center px-6 pb-[calc(env(safe-area-inset-bottom,0px)+18px)] pt-[calc(env(safe-area-inset-top,0px)+18px)]">
        <div className="slam flex justify-center">
          <HeroPortrait id={m.id} size={Math.round(Math.min(240, window.innerHeight * 0.32))} />
        </div>
        <span className="cine-item mt-1 inline-block rounded-full border-[2.5px] px-4 py-0.5 font-display text-[16px]" style={{ background: '#fff6e6', borderColor: 'var(--ink)', animationDelay: '.1s' }}>
          {RARITIES[m.rarity]}, {Math.floor(res.distance)} m
        </span>
        <h2 className="cine-item mt-2 font-display text-[clamp(32px,11vw,46px)] leading-[1.02]" style={{ color: '#fff6e6', WebkitTextStroke: '9px var(--ink)', paintOrder: 'stroke fill', animationDelay: '.18s' }}>
          {m.name}
        </h2>
        <p className="cine-item mt-1.5 text-[16px] font-extrabold" style={{ animationDelay: '.26s' }}>{m.line}</p>
        <div className="cine-item card mt-3 w-full max-w-[340px] px-4 py-2.5 text-[14.5px] leading-snug" style={{ color: 'var(--text)', animationDelay: '.34s' }}>
          <span className="font-display text-volt">
            {res.outcome === 'new' ? 'New manager! ' : res.outcome === 'level' ? `Level ${res.level}! ` : `Top level already, so +${formatShort(res.credits)} CR. `}
          </span>
          {effectText(m.id, res.level)}
        </div>
        <div className="cine-item mt-1 w-full max-w-[340px]" style={{ animationDelay: '.44s' }}>
          {open && (
            <button
              className={`${cta} btn-gold sheen`}
              onClick={(e) => {
                post(open.slot, m.id);
                fx.claim(atEvent(e));
                onClose();
              }}
            >
              Run the {open.name}
            </button>
          )}
          {crew.launches > 0 && (
            <button className={`${cta} ${open ? '' : 'btn-gold'}`} onClick={onAgain}>
              Launch again ({crew.launches} left)
            </button>
          )}
          <button className={cta} onClick={onClose}>
            Back to the city
          </button>
        </div>
      </div>
    </div>
  );
}
