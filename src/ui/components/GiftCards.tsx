import type { ReactNode } from 'react';
import { useGame } from '../../store/gameStore';
import { SOCIALS } from '../../content/monetization';
import { CONFIG } from '../../content/config';
import { formatShort, formatTime } from '../../engine/format';
import { PREVIEW } from '../../platform/preview';
import { fx } from '../feedback';
import { PLAY, useVideo } from '../hooks/useVideo';
import { CoinIcon, FlaskIcon } from './icons';

/** The Agora's two ways to get currency besides earning it. docs/ADS.md. */

function Head({ title, note }: { title: string; note?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <h2 className="font-display text-[18px]">{title}</h2>
      {note && <span className="font-mono text-[12px] text-ink-dim">{note}</span>}
    </div>
  );
}

export function CurrencyVideoCard() {
  const { video, studying } = useGame((s) => s.display.gifts);
  const watchForCurrency = useGame((s) => s.actions.watchForCurrency);
  const [busyC, credits] = useVideo(() => watchForCurrency('credits'), fx.claim);
  const [busyR, research] = useVideo(() => watchForCurrency('research'), fx.upgrade);
  const busy = busyC || busyR;
  const open = video.left > 0 && video.wait <= 0;
  const minutes = Math.round(CONFIG.AD_CURRENCY_SECONDS / 60);
  return (
    <div className="card p-3.5">
      <Head title="Free currency" note={`${video.left} of ${video.limit} left today`} />
      <p className="mt-0.5 font-body text-[12.5px] leading-snug text-ink-dim">
        {open
          ? `${minutes} minutes of your own output, handed over now.`
          : video.left > 0
            ? `The next one is ready in ${formatTime(Math.ceil(video.wait))}.`
            : 'That’s all for today. More after midnight.'}
      </p>
      {open && (
        <div className="mt-2.5 flex gap-2">
          <button className="btn btn-gold flex flex-1 items-center justify-center gap-1 px-2 pb-2.5 pt-2 font-display text-[15px]" disabled={busy} onClick={credits}>
            {PLAY}<CoinIcon size={18} />+{formatShort(video.credits)} CR
          </button>
          {studying && video.research > 0 && (
            <button className="btn btn-blue flex flex-1 items-center justify-center gap-1 px-2 pb-2.5 pt-2 font-display text-[15px]" disabled={busy} onClick={research}>
              {PLAY}<FlaskIcon size={18} />+{formatShort(video.research)} RP
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Long enough for the other app to have come up; if it has, this waits for the player's return. */
const VISIT_MS = 1500;

export function SocialsCard() {
  const { social, visited } = useGame((s) => s.display.gifts);
  const visitSocial = useGame((s) => s.actions.visitSocial);
  const rows = SOCIALS.filter((x) => x.url || PREVIEW);
  if (rows.length === 0) return null;
  return (
    <div className="card p-3.5">
      <Head title="Find the cats online" />
      <p className="mt-0.5 font-body text-[12.5px] leading-snug text-ink-dim">
        Stop by each one for a gift. Following is up to you.
        {PREVIEW && rows.some((x) => !x.url) && <b className="text-danger"> Preview: the links aren’t set yet.</b>}
      </p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {rows.map((x) => {
          const done = visited.includes(x.id);
          return (
            <li key={x.id} className="well flex items-center gap-2.5 px-2.5 py-2">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-extrabold">{x.name}</div>
                <div className="text-[12.5px] text-ink-dim">{done ? 'Gift collected' : `+${formatShort(social)} CR and a Catapult launch`}</div>
              </div>
              {/* A plain anchor: Capacitor hands these to the browser or the app itself. */}
              <a
                className={`btn shrink-0 px-3.5 pb-2 pt-1.5 font-display text-[15px] ${done ? '' : 'btn-gold'}`}
                {...(x.url ? { href: x.url, target: '_blank', rel: 'noreferrer' } : { role: 'button', tabIndex: 0 })}
                onClick={() => {
                  fx.tap();
                  if (!done) window.setTimeout(() => visitSocial(x.id), VISIT_MS);
                }}
              >
                {done ? 'Open' : 'Visit'}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
