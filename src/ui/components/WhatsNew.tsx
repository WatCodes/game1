import { useEffect, useRef } from 'react';
import { WHATS_NEW, type WhatsNewArt } from '../../content/whats-new';
import { game } from '../../store/gameStore';
import { storageRead, storageWrite } from '../../platform/storage';
import { fx } from '../feedback';
import { ageFor } from '../world/ages';
import { CALM, catFront, FURS, WALTER_FUR } from '../world/cat';
import { boltPath, ink, type C2D } from '../world/ink';
import { paintSpark } from '../world/props';
import { paintWonder } from '../world/wonders';
import { introSeen } from './IntroOverlay';
import { Sprite } from './Sprite';

const KEY = 'kardashev:ui:whats-new';
/** Call when a new player finishes the intro: it is all new to them already. */
export const markNewsSeen = () => void storageWrite(KEY, WHATS_NEW.id);
/** Only for someone who has played before this update. */
export const hasNews = () => introSeen() && game.stats.lifetimePower > 0 && storageRead(KEY) !== WHATS_NEW.id;

const face = (t: number) => ({ ...CALM, blink: t % 3.6 < 0.15 ? 1 : 0 });
const ART: Record<WhatsNewArt, (c: C2D, t: number) => void> = {
  wonder: (c, t) => {
    c.translate(0, -5);
    c.scale(0.4, 0.4);
    paintWonder(c, ageFor(4), 4, 0, 0, 1, t);
  },
  colony: (c, t) => {
    c.translate(0, 14);
    c.scale(0.8, 0.8);
    catFront(c, { ...FURS[0], hat: 'laurel' }, { t, face: face(t) });
  },
  spark: (c, t) => {
    c.translate(3, -16);
    c.scale(1.15, 1.15);
    paintSpark(c, t * 11, true, t);
  },
  gods: (c, t) => {
    c.translate(0, 18);
    c.scale(0.78, 0.78);
    catFront(c, { coat: '#ffffff', shade: '#ccd3e6', eye: '#5cc8f2', hat: 'thunder' }, { t, face: face(t) });
  },
};
const rider = (c: C2D, t: number) => {
  c.translate(Math.sin(t * 1.3) * 4, -34 + Math.sin(t * 2) * 4);
  c.scale(1.45, 1.45);
  c.save();
  c.translate(0, 9);
  c.rotate(1.02 + Math.sin(t * 1.7) * 0.04);
  boltPath(c, 1.25);
  ink(c, '#ffce2e', 3);
  c.restore();
  catFront(c, { ...WALTER_FUR, hat: 'crown' }, { t, face: face(t) });
};

/** One card, once. The courtyard makes its entrance when it closes. */
export function WhatsNew({ onClose }: { onClose: () => void }) {
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => go.current?.focus({ preventScroll: true }), []);
  const close = () => {
    markNewsSeen();
    fx.levelUp();
    onClose();
  };
  return (
    <div className="cine-bg fixed inset-0 z-50 overflow-y-auto overflow-x-hidden" role="dialog" aria-modal="true" aria-label={WHATS_NEW.title}>
      <div className="cine-rays spin-slow fixed left-1/2 top-[24%] -ml-[480px] -mt-[480px] h-[960px] w-[960px]" aria-hidden />
      {/* At least a screen tall, and centred; on a short phone it scrolls instead. */}
      <div className="relative flex min-h-full flex-col items-center justify-center px-6 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] pt-[calc(env(safe-area-inset-top,0px)+12px)]">
      <div className="news-hero cine-item relative">
        <Sprite paint={rider} width={210} height={172} />
      </div>
      <h2
        className="cine-item relative mt-1 text-center font-display text-[36px] leading-[1.02]"
        style={{ color: 'var(--amber)', WebkitTextStroke: '8px var(--ink)', paintOrder: 'stroke fill', animationDelay: '.15s' }}
      >
        {WHATS_NEW.title}
      </h2>
      <p className="cine-item relative mt-2 max-w-[290px] text-center text-[14.5px] leading-snug" style={{ animationDelay: '.25s' }}>
        {WHATS_NEW.line}
      </p>
      <div className="relative mt-4 flex w-full max-w-sm flex-col gap-2">
        {WHATS_NEW.items.map((it, i) => (
          <div key={it.art} className="cine-item card flex items-center gap-3 px-2.5 py-1.5" style={{ animationDelay: `${0.4 + i * 0.13}s` }}>
            <div className="shrink-0 overflow-hidden rounded-[13px] border-[2.5px]" style={{ borderColor: 'var(--ink)', background: ['#f0803c', '#5aa8e8', '#2c3f7c', '#a07be8'][i] }}>
              <Sprite paint={ART[it.art]} width={62} height={58} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display text-[16.5px] leading-tight">{it.title}</div>
              <div className="text-[13px] leading-snug text-ink-dim">{it.text}</div>
            </div>
          </div>
        ))}
      </div>
      <button ref={go} className="cine-item btn btn-gold sheen relative mt-5 w-full max-w-sm pb-3.5 pt-3 font-display text-[19px]" style={{ animationDelay: '1s' }} onClick={close}>
        Show me
      </button>
      </div>
    </div>
  );
}
