import { useRef, useState, type ComponentType } from 'react';
import { useGame } from '../../store/gameStore';
import { formatShort } from '../../engine/format';
import { Rolling } from '../motion';
import { CurrencyCard, type CardAnchor, type CurrencyId } from './CurrencyCard';
import { CoinIcon, FlaskIcon, StarIcon } from './icons';

const whole = (n: number) => formatShort(Math.floor(n));

function Chip({
  id,
  label,
  value,
  rate,
  Icon,
  active,
  onTap,
}: {
  id: CurrencyId;
  label: string;
  value: number;
  rate?: string;
  Icon: ComponentType<{ size?: number }>;
  active: boolean;
  onTap: () => void;
}) {
  return (
    // A button, not a span: players asked what these mean, and tapping the
    // thing you are confused by is the first thing anyone tries.
    <button
      data-counter={id}
      className="btn flex h-[38px] min-w-0 flex-1 items-center gap-1.5 !rounded-full pl-1 pr-2.5"
      onClick={onTap}
      aria-expanded={active}
      aria-label={`${label}: ${whole(value)}. What is this?`}
    >
      <span className="shrink-0">
        <Icon size={25} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start justify-center">
        <Rolling value={value} format={whole} className="font-display text-[15px] leading-none" />
        {rate && <span className="mt-px text-[10.5px] font-extrabold leading-none text-ink-dim">{rate}</span>}
      </span>
    </button>
  );
}

export function ResourceBar() {
  const rp = useGame((s) => s.display.rp);
  const rpRate = useGame((s) => s.display.rpRate);
  const kp = useGame((s) => s.display.kp);
  const prestige = useGame((s) => s.display.prestige);
  const credits = useGame((s) => s.display.credits);
  const [open, setOpen] = useState<CurrencyId | null>(null);
  const [anchor, setAnchor] = useState<CardAnchor | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const toggle = (id: CurrencyId) => {
    // Measured on open: the card is portalled out of the header, so it needs the
    // bar's on-screen position rather than inheriting it.
    const r = bar.current?.getBoundingClientRect();
    if (r) setAnchor({ top: r.bottom, left: r.left, width: r.width });
    setOpen((cur) => (cur === id ? null : id));
  };
  const rateText = (n: number) => `+${n < 100 ? n.toFixed(1) : formatShort(n)}/s`;

  return (
    <div ref={bar} className="flex items-center gap-1.5 px-3 pb-2.5 pt-2.5">
      <Chip id="cr" label="Credits" value={credits} Icon={CoinIcon} active={open === 'cr'} onTap={() => toggle('cr')} />
      <Chip id="rp" label="Research Points" value={rp} rate={rateText(rpRate)} Icon={FlaskIcon} active={open === 'rp'} onTap={() => toggle('rp')} />
      <Chip id="kp" label="Kardashev Points" value={kp} rate={`×${prestige < 100 ? prestige.toFixed(1) : formatShort(prestige)}`} Icon={StarIcon} active={open === 'kp'} onTap={() => toggle('kp')} />
      {open && anchor && <CurrencyCard id={open} anchor={anchor} onClose={() => setOpen(null)} />}
    </div>
  );
}
