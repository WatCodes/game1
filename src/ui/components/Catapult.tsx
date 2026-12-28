import { useCallback, useEffect, useRef, useState } from 'react';
import { CREW, MANAGER_BY_ID, RARITIES, TAPS, type Rarity } from '../../content/crew';
import { tapGrade, type LaunchResult } from '../../engine/crew';
import { formatShort } from '../../engine/format';
import { useGame } from '../../store/gameStore';
import { atEvent, fx } from '../feedback';
import { WALTER_FUR, type Fur } from '../world/cat';
import type { HatId } from '../world/hats';
import { RARITY_COLOR } from '../world/heroes';
import { drawLaunch, LAUNCH_W, PX, stage, zoneAt, type Shot } from '../world/launch';
import { effectText } from './CrewPanel';
import { HeroPortrait } from './HeroPortrait';
import { CatapultIcon } from './icons';

const SWEEP = 72; // degrees either side of centre
const LEG = [[0, 0.4, 1], [0.4, 0.62, 0.42], [0.62, 0.77, 0.17], [0.77, 0.86, 0.06]] as const; // bounces: from, to, height
const calmMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const travelled = (p: number) => 1 - (1 - p) ** 2.2;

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
const BANDS: [number, number, string][] = [
  [-1, -0.68, '#8296c8'], [-0.68, -0.36, '#4fc3f2'], [-0.36, -0.14, '#ff8a55'], [-0.14, 0.14, '#ffce2e'],
  [0.14, 0.36, '#ff8a55'], [0.36, 0.68, '#4fc3f2'], [0.68, 1, '#8296c8'],
];

const newShot = (): Shot => ({
  phase: 'aim', t: 0, x: 0, dx: 0, h: 0, rot: 0, arm: 0, wobble: 0, popped: false, zone: 0, speed: 0, shake: 0, flash: 0, flashColor: '#fff', parts: [],
});

/**
 * The luck mini game (docs/CREW.md): stop the needle, watch the urn fly, meet
 * the manager. The result is rolled and saved the instant the player taps; this
 * component only performs it, so skipping or closing never changes a prize.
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
  const launchCatapult = useGame((s) => s.actions.launchCatapult);
  const launches = useGame((s) => s.display.crew.launches);
  const canvas = useRef<HTMLCanvasElement>(null);
  const needle = useRef<SVGGElement>(null);
  const distance = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const aimBox = useRef<HTMLDivElement>(null);
  const shot = useRef<Shot>(newShot());
  const offset = useRef(-1);
  const result = useRef<LaunchResult | null>(null);
  const skipped = useRef(false);
  const [phase, setPhase] = useState<Shot['phase']>('aim');
  const [shout, setShout] = useState<{ id: number; text: string; color: string } | null>(null);
  const say = useCallback((text: string, color: string) => setShout((p) => ({ id: (p?.id ?? 0) + 1, text, color })), []);

  useEffect(() => {
    const cv = canvas.current;
    const g = cv?.getContext('2d');
    if (!cv || !g) return;
    const calm = calmMotion();
    let raf = 0;
    let last = performance.now();
    let bounce = 0;
    let zone = 0;
    let shakes = 0;
    let settle = 0;
    let lift = 0;
    const go = (p: Shot['phase']) => {
      shot.current.phase = p;
      shot.current.t = 0;
      setPhase(p);
    };
    let H = 800; // design units; the frame below keeps it current
    const burst = (n: number, v: number, colors: string[], y: number) => {
      const { urnX } = stage(H);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 7;
        const k = v * (0.3 + Math.random());
        shot.current.parts.push({ x: urnX, y, vx: Math.cos(a) * k, vy: Math.sin(a) * k - v * 0.3, r: 2 + Math.random() * 6, life: 1, color: colors[i % colors.length] });
      }
    };
    const step = (dt: number) => {
      const s = shot.current;
      const { ground, urnX, r } = stage(H);
      s.t += dt;
      s.dx = 0;
      s.shake = Math.max(0, s.shake - dt * 40);
      s.flash = Math.max(0, s.flash - dt * 2.2);
      const res = result.current;
      if (s.phase === 'aim') {
        offset.current = Math.sin(s.t * 3.1 - 1.57);
        needle.current?.setAttribute('transform', `rotate(${offset.current * SWEEP} 150 146)`);
      } else if (s.phase === 'loose') {
        // A beat of tension, then the arm snaps over.
        const p = Math.max(0, Math.min(1, (s.t - 0.35) / 0.14));
        s.arm = p * p;
        if (p >= 1) {
          bounce = 0; zone = 0; shakes = 0;
          s.flash = 0.5; s.flashColor = '#fff4c4'; s.shake = 18;
          fx.channel(true);
          go('fly');
          burst(26, 320, ['#ffce2e', '#fff', '#f0703c'], ground - 90);
        }
      } else if (s.phase === 'fly' && res) {
        const T = (calm ? 2.4 : 4.6) + (1.8 * res.distance) / (CREW.ZONE_LENGTH * 4);
        const p = skipped.current ? 1 : Math.min(1, s.t / T);
        const x = res.distance * travelled(p);
        s.dx = x - s.x; s.x = x; s.speed = s.dx / Math.max(dt, 0.001);
        s.rot += ((s.dx * PX) / 32) * (p < 0.86 ? 0.35 : 1);
        let i = LEG.findIndex((l) => p < l[1]);
        if (i < 0) i = LEG.length;
        const leg = LEG[i];
        const q = leg ? (p - leg[0]) / (leg[1] - leg[0]) : 0;
        s.h = leg ? 4 * q * (1 - q) * leg[2] * H * 0.4 + (i === 0 ? 90 * (1 - q) : 0) : 0;
        if (i > bounce && !skipped.current) {
          bounce = i;
          s.shake = [0, 14, 8, 4, 2][i];
          burst(14 - i * 2, 210, zoneAt(x) === 1 ? ['#a9ecf5', '#fff'] : ['#ffe2a8', '#fff'], ground);
          fx.thud();
        }
        if (!skipped.current && Math.random() < dt * 50) {
          s.parts.push({ x: urnX, y: ground - r - s.h, vx: 0, vy: -30, r: 3 + Math.random() * 5, life: 0.9, color: Math.random() < 0.5 ? '#ffce2e' : '#fff', trail: true });
        }
        if (zoneAt(x) > zone) {
          zone = zoneAt(x);
          if (!skipped.current) {
            say(RARITIES[zone] + '!', RARITY_COLOR[zone as Rarity]);
            s.flash = 0.4; s.flashColor = RARITY_COLOR[zone as Rarity]; s.shake = 10;
            fx.stage();
          }
        }
        if (distance.current) distance.current.textContent = `${Math.floor(x)} m`;
        if (marker.current) marker.current.style.left = `${Math.min(100, x / (CREW.ZONE_LENGTH * 0.04))}%`;
        if (p >= 1) {
          s.h = 0; s.parts = []; s.zone = res.rarity;
          settle = ((s.rot + Math.PI) % (2 * Math.PI)) - Math.PI;
          go('open');
        }
      } else if (s.phase === 'open' && res) {
        s.rot = settle * Math.max(0, 1 - s.t / 0.4);
        const k = s.t - 0.5;
        const n = Math.floor(k / 0.42);
        s.wobble = !calm && k > 0 && k < 1.26 && k % 0.42 < 0.26 ? Math.sin(k * 60) * 0.26 : 0;
        if (k > 0 && n >= shakes && n < 3) { shakes = n + 1; s.shake = 5 + n * 5; fx.boop(); }
        if (k > 1.4 && !s.popped) {
          s.popped = true; s.flash = 0.7; s.flashColor = '#fff'; s.shake = 20;
          burst(60, 500, [RARITY_COLOR[res.rarity], '#fff', '#f0703c'], ground - r * 2);
          if (res.rarity === 3) fx.ascend();
          else fx.levelUp();
        }
        if (k > 1.75) go('card');
      }
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (shot.current.phase === 'card') return;
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (!w || !h) return;
      const d = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
        cv.width = Math.round(w * d);
        cv.height = Math.round(h * d);
      }
      const k = w / LAUNCH_W;
      H = h / k;
      g.setTransform(k * d, 0, 0, k * d, 0, 0);
      step(dt);
      const s = shot.current;
      const meterTop = (h - (aimBox.current?.offsetHeight ?? 0)) / k - 34;
      if (s.phase === 'aim') lift = Math.max(0, stage(H).ground - Math.max(H * 0.32, meterTop));
      drawLaunch(g, H, s, now / 1000, dt, calm, s.phase === 'aim' ? lift : s.phase === 'loose' ? lift * Math.max(0, 1 - s.t / 0.3) : 0, fur.current);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [say]);

  /** The needle's last drawn position is what the player saw, so it's what counts. */
  const loose = useCallback(() => {
    const s = shot.current;
    if (s.phase !== 'aim' || s.t < 0.25) return;
    const grade = tapGrade(offset.current);
    const res = launchCatapult(grade);
    if (!res) return;
    result.current = res;
    s.phase = 'loose';
    s.t = 0;
    setPhase('loose');
    say(TAPS[grade].name + (grade < 2 ? '!' : ''), ['#ffce2e', '#ff8a55', '#4fc3f2', '#fff6e6'][grade]);
    fx.tap();
  }, [launchCatapult, say]);

  const again = () => {
    shot.current = newShot();
    result.current = null;
    skipped.current = false;
    setShout(null);
    if (marker.current) marker.current.style.left = '0%';
    if (distance.current) distance.current.textContent = '';
    setPhase('aim');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (shot.current.phase === 'aim' || shot.current.phase === 'card')) onClose(shot.current.phase === 'card');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="absolute inset-0 z-50 touch-none select-none overflow-hidden"
      style={{ background: '#3f9be8' }}
      role="dialog"
      aria-modal="true"
      aria-label="The Catapult"
      // Pointerdown, not click: iOS drops clicks over animating content, and
      // timing is the whole game here.
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest('[data-no-launch]')) loose();
      }}
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
      <div className="safe-top absolute inset-x-0 top-0">
        <div className="flex items-center gap-3 px-3 pt-3" style={{ visibility: phase === 'card' ? 'hidden' : undefined }}>
          <button
            data-no-launch
            className="btn min-h-[42px] shrink-0 px-4 font-display text-[15px]"
            onClick={() => {
              if (phase === 'aim') onClose(false);
              else if (phase === 'open') shot.current.t = Math.max(shot.current.t, 1.9);
              else {
                skipped.current = true;
                if (phase === 'loose') shot.current.t = 1;
              }
            }}
          >
            {phase === 'aim' ? 'Back' : 'Skip'}
          </button>
          <div className="relative grid h-6 flex-1 grid-cols-4 rounded-full border-[2.5px]" style={{ borderColor: 'var(--ink)' }} aria-hidden>
            {RARITIES.map((name, i) => (
              <span key={name} style={{ background: RARITY_COLOR[i as Rarity], borderRadius: i === 0 ? '10px 0 0 10px' : i === 3 ? '0 10px 10px 0' : 0 }} />
            ))}
            <span ref={marker} className="absolute -top-2 h-9 w-3.5 -translate-x-1/2 rounded-full border-[2.5px]" style={{ background: '#fff6e6', borderColor: 'var(--ink)', left: 0 }} />
          </div>
        </div>
        <div
          ref={distance}
          data-distance
          className="mt-3 text-center font-display text-[46px] leading-none"
          style={{ color: '#fff6e6', WebkitTextStroke: '9px var(--ink)', paintOrder: 'stroke fill', visibility: phase === 'card' ? 'hidden' : undefined }}
        />
        {shout && phase !== 'card' && (
          <div key={shout.id} className="shout mt-3 text-center font-display text-[56px] leading-none" style={{ color: shout.color }} role="status">
            {shout.text}
          </div>
        )}
      </div>

      {phase === 'aim' && (
        <div ref={aimBox} className="safe-bottom absolute inset-x-0 bottom-0 px-4 pb-3 text-center">
          <svg viewBox="0 0 300 164" className="mx-auto block w-[min(100%,300px,44vh)]" aria-hidden>
            <path d={arc(-1.04, 1.04)} fill="none" stroke="var(--ink)" strokeWidth="46" />
            {BANDS.map(([a, b, c]) => <path key={a} d={arc(a, b)} fill="none" stroke={c} strokeWidth="38" />)}
            <g ref={needle}><path d="M143 146L150 20l7 126z" fill="#fff6e6" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" /></g>
            <circle cx="150" cy="146" r="14" fill="var(--terra)" stroke="var(--ink)" strokeWidth="4.5" />
          </svg>
          <button
            className="btn btn-gold sheen mt-2 w-full pb-4 pt-3 font-display text-[21px]"
            onClick={(e) => {
              if (e.detail === 0) loose(); // keyboard only
            }}
          >
            Tap on yellow to launch!
          </button>
          <p className="mt-2 text-[13px] font-extrabold" style={{ color: '#fff', textShadow: '0 1.5px 0 var(--ink), 0 0 4px var(--ink)' }}>
            {launches} {launches === 1 ? 'launch' : 'launches'} ready
          </p>
        </div>
      )}
      {phase === 'card' && result.current && <Reveal res={result.current} onAgain={again} onClose={() => onClose(true)} />}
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
  return (
    <div data-no-launch className="absolute inset-0 overflow-y-auto overflow-x-hidden text-center" style={{ background: color, touchAction: 'pan-y', color: 'var(--ink)' }}>
      <div className="pointer-events-none fixed left-1/2 top-[30%] -ml-[600px] -mt-[600px] h-[1200px] w-[1200px]" aria-hidden>
        <div className="cine-rays rays-light spin-slow h-full w-full" />
      </div>
      <div className="relative flex min-h-full flex-col items-center justify-center px-6 pb-[calc(env(safe-area-inset-bottom,0px)+18px)] pt-[calc(env(safe-area-inset-top,0px)+18px)]">
        <div className="cine-item flex justify-center">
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
