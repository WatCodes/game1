import type { ReactNode } from 'react';
import type { Fur } from '../world/cat';
import { CatPortrait } from './CatPortrait';

/** Whoever runs this place, and what they have to say about it right now. */
export function Keeper({ fur, children }: { fur: Fur; children: ReactNode }) {
  return (
    <div className="flex items-end gap-1">
      <CatPortrait fur={fur} width={78} height={104} scale={0.98} className="-mb-1 shrink-0" />
      <p
        key={String(children)}
        className="badge-in relative mb-3 flex-1 rounded-2xl border-[2.5px] px-3 py-2 text-[13.5px] font-extrabold leading-snug"
        style={{ background: '#fff6e2', borderColor: 'var(--ink)', color: 'var(--ink)', boxShadow: '0 3px 0 var(--ink)' }}
      >
        <span
          className="absolute -left-[8px] bottom-3 h-3 w-3 rotate-45 border-b-[2.5px] border-l-[2.5px]"
          style={{ background: '#fff6e2', borderColor: 'var(--ink)' }}
          aria-hidden
        />
        {children}
      </p>
    </div>
  );
}
