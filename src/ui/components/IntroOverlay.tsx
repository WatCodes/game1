import { useEffect, useRef, useState } from 'react';
import { storageRead, storageWrite } from '../../platform/storage';
import { FURS } from '../world/cat';
import { fx } from '../feedback';
import { CatPortrait } from './CatPortrait';

const SEEN_KEY = 'kardashev:ui:intro';

/**
 * First-run intro. The premise is delivered *in the courtyard* rather than on
 * abstract cards: a spotlight picks out whatever Pyrrha is talking about.
 *
 * Premise, the dock, the send-off — and no instructions. Anything a player has
 * to *do* is a tutorial moment (docs/TUTORIAL.md) that appears beside the real
 * control at the point it will work.
 */
interface Beat {
  /** Spotlight centre and radius. */
  x: string;
  y: string;
  r: number;
  bubbleTop: string;
  copy: string;
}

const BEATS: Beat[] = [
  { x: '50%', y: '52%', r: 150, bubbleTop: '58%', copy: 'Zeus hoards the lightning. We’re going to borrow it.' },
  { x: '50%', y: '100%', r: 270, bubbleTop: '46%', copy: 'The Lab, the Wonder, the Market, the Agora. Everything you need is along the bottom.' },
  { x: '50%', y: '60%', r: 560, bubbleTop: '190px', copy: 'The city is yours now, keeper. Light it up.' },
];

/** Whether the intro has already run on this device. */
export function introSeen(): boolean {
  return storageRead(SEEN_KEY) === 'seen';
}

/** `onFinish` lets the tutorial layer start only once the intro is out of the way. */
export function IntroOverlay({ onFinish }: { onFinish?: () => void }) {
  const [open, setOpen] = useState(() => !introSeen());
  const [step, setStep] = useState(0);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) btnRef.current?.focus();
  }, [open, step]);

  if (!open) return null;

  const finish = () => {
    storageWrite(SEEN_KEY, 'seen'); // if it fails, the intro shows again next launch
    setOpen(false);
    onFinish?.();
  };

  const beat = BEATS[step];
  const last = step === BEATS.length - 1;
  const advance = () => {
    fx.tap();
    if (last) finish();
    else setStep((s) => s + 1);
  };

  return (
    <div className="absolute inset-0 z-50" role="dialog" aria-modal="true" aria-label="Introduction" onClick={advance}>
      <div
        key={`light-${step}`}
        className="scrim absolute inset-0"
        style={{ background: `radial-gradient(circle ${beat.r}px at ${beat.x} ${beat.y}, transparent 0 82%, rgba(8,13,34,.74) 84%)` }}
      />

      <div key={step} className="cine-item absolute inset-x-5" style={{ top: beat.bubbleTop }}>
        <CatPortrait fur={FURS[5]} width={104} height={104} scale={1.3} className="relative -mb-3 ml-2" />
        <div className="relative rounded-[22px] px-5 pb-4 pt-3.5" style={{ background: '#fff6e2', color: 'var(--ink)', border: '2.5px solid var(--ink)', boxShadow: '0 5px 0 var(--ink)' }}>
          <div className="font-display text-[16px]" style={{ color: '#c4481a' }}>
            Pyrrha
          </div>
          <p className="mt-0.5 text-[17px] font-extrabold leading-snug">{beat.copy}</p>
          <div className="mt-3 flex items-center gap-1.5">
            {BEATS.map((_, i) => (
              <span key={i} className="h-2.5 rounded-full border-2 transition-all duration-300" style={{ width: i === step ? 24 : 10, background: i === step ? 'var(--amber)' : 'transparent', borderColor: 'var(--ink)' }} />
            ))}
            <span className="flex-1" />
            {!last && (
              <button
                className="px-2 py-1.5 text-[14px] font-extrabold opacity-70"
                onClick={(e) => {
                  e.stopPropagation();
                  finish();
                }}
              >
                Skip
              </button>
            )}
            <button
              ref={btnRef}
              className="btn btn-gold px-5 pt-1.5 font-display text-[16px]"
              onClick={(e) => {
                e.stopPropagation();
                advance();
              }}
            >
              {last ? 'Light it up' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
